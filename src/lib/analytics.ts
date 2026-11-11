import crypto from "crypto";
import { Db, MongoClient } from "mongodb";
import { NextRequest } from "next/server";
import { PlatformId } from "./platforms";

const EVENT_TTL_SECONDS = 90 * 24 * 60 * 60; // 90 days retention for raw telemetry_events

export type TelemetryEventType = "visit" | "extract" | "download";
export type TelemetryEventStatus = "success" | "error";

export interface TelemetryEventRecord {
  id: string;
  type: TelemetryEventType;
  status: TelemetryEventStatus;
  timestamp: number;
  createdAt: Date;
  dateKey: string; // YYYY-MM-DD (UTC)
  visitorHash: string;
  ipMasked: string;
  country: string;
  city: string | null;
  device: "Desktop" | "Mobile" | "Tablet" | "Bot";
  browser: string;
  os: string;
  referrer: string;
  path: string;
  url?: string;
  title?: string;
  uploader?: string | null;
  thumbnail?: string | null;
  platformId?: PlatformId;
  mode?: "video" | "audio";
  qualityLabel?: string;
  ext?: string;
  filesize?: number | null;
  durationMs?: number | null;
  errorMessage?: string | null;
}

export interface DownloadHistoryRecord {
  id: string;
  timestamp: number;
  createdAt: Date;
  url: string;
  title: string;
  uploader: string | null;
  thumbnail: string | null;
  mediaDuration: number | null;
  platformId: PlatformId;
  mode: "video" | "audio";
  formatSelector?: string;
  ext: string;
  audioQualityArg?: string;
  qualityLabel: string;
  filename: string;
  filesize: number;
  durationMs: number | null;
  visitorHash: string;
  ipMasked: string;
  country: string;
  city: string | null;
  device: "Desktop" | "Mobile" | "Tablet" | "Bot";
  browser: string;
  os: string;
}

export interface DailyRollupRecord {
  _id: string; // YYYY-MM-DD
  dateKey: string;
  visits: number;
  extractions: number;
  downloads: number;
  errors: number;
  bandwidthBytes: number;
}

export interface DynamicAdminSettings {
  cookiesText: string;
  proxyUrl: string;
  updatedAt: number | null;
}

declare global {
  // Cached outside handler scope so warm Vercel serverless invocations reuse the pool
  // eslint-disable-next-line no-var
  var __toolixMongoClientPromise: Promise<MongoClient> | undefined;
  // eslint-disable-next-line no-var
  var __toolixMongoIndexesReady: boolean | undefined;
}

let lastMongoError: string | null = null;

export async function getMongoDb(): Promise<Db | null> {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) return null;

  try {
    if (!globalThis.__toolixMongoClientPromise) {
      const client = new MongoClient(uri, {
        // Serverless/Next.js API pool sizing: each Vercel function instance holds its own pool,
        // so maxPoolSize: 5 prevents exhausting Atlas M0/M2 500-connection limits under burst concurrency.
        maxPoolSize: 5,
        // Allow completely idle serverless containers to hold 0 open sockets.
        minPoolSize: 0,
        // Prune idle sockets after 20s to avoid connection accumulation across warm containers.
        maxIdleTimeMS: 20000,
        // Fail fast (5s) if network/IP whitelist blocks Atlas so user downloads are never stalled.
        connectTimeoutMS: 5000,
        serverSelectionTimeoutMS: 5000,
        // Bound individual telemetry & dashboard queries to 15s so sockets never hang indefinitely.
        socketTimeoutMS: 15000,
      });
      globalThis.__toolixMongoClientPromise = client.connect().catch((err) => {
        globalThis.__toolixMongoClientPromise = undefined;
        throw err;
      });
    }

    const connectedClient = await globalThis.__toolixMongoClientPromise;
    const dbName = process.env.MONGODB_DB?.trim() || "toolix";
    const db = connectedClient.db(dbName);
    lastMongoError = null;

    if (!globalThis.__toolixMongoIndexesReady) {
      globalThis.__toolixMongoIndexesReady = true;
      Promise.all([
        db
          .collection("telemetry_events")
          .createIndex(
            { createdAt: -1 },
            { expireAfterSeconds: EVENT_TTL_SECONDS, background: true }
          ),
        db
          .collection("telemetry_events")
          .createIndex({ type: 1, createdAt: -1 }, { background: true }),
        db
          .collection("download_history")
          .createIndex({ timestamp: -1 }, { background: true }),
        db
          .collection("download_history")
          .createIndex({ id: 1 }, { unique: true, background: true }),
      ]).catch(() => {
        // Ignore index creation race/permissions on restricted users
      });
    }

    return db;
  } catch (err: unknown) {
    lastMongoError =
      err instanceof Error ? err.message : "MongoDB connection failed";
    return null;
  }
}

function toDateKey(ts: number): string {
  return new Date(ts).toISOString().slice(0, 10);
}

function maskIp(ip: string): string {
  const clean = ip.trim();
  if (!clean || clean === "127.0.0.1" || clean === "::1") return "127.0.0.x";
  if (clean.includes(".")) {
    const parts = clean.split(".");
    if (parts.length === 4) {
      return `${parts[0]}.${parts[1]}.${parts[2]}.x`;
    }
  }
  if (clean.includes(":")) {
    const parts = clean.split(":").filter(Boolean);
    return `${parts.slice(0, 3).join(":")}::*`;
  }
  return "hidden";
}

function parseUserAgent(ua: string): {
  device: "Desktop" | "Mobile" | "Tablet" | "Bot";
  browser: string;
  os: string;
} {
  const lower = ua.toLowerCase();
  if (
    /bot|crawler|spider|lighthouse|headless|slurp|bingpreview|facebookexternalhit|curl|python|wget/i.test(
      lower
    )
  ) {
    return { device: "Bot", browser: "Bot", os: "Bot" };
  }

  let device: "Desktop" | "Mobile" | "Tablet" = "Desktop";
  if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(ua)) {
    device = "Tablet";
  } else if (
    /mobi|iphone|ipod|android|blackberry|iemobile|opera mini/i.test(ua)
  ) {
    device = "Mobile";
  }

  let browser = "Other";
  if (/edg\//i.test(ua)) browser = "Edge";
  else if (/opr\/|opera/i.test(ua)) browser = "Opera";
  else if (/firefox|fxios/i.test(ua)) browser = "Firefox";
  else if (/chrome|crios/i.test(ua)) browser = "Chrome";
  else if (/safari/i.test(ua)) browser = "Safari";

  let os = "Other";
  if (/windows nt/i.test(ua)) os = "Windows";
  else if (/android/i.test(ua)) os = "Android";
  else if (/iphone|ipad|ipod/i.test(ua)) os = "iOS";
  else if (/mac os x|macintosh/i.test(ua)) os = "macOS";
  else if (/linux/i.test(ua)) os = "Linux";

  return { device, browser, os };
}

function parseReferrerHost(
  refHeader: string | null,
  ownHost: string | null
): string {
  if (!refHeader) return "Direct";
  try {
    const u = new URL(refHeader);
    const host = u.hostname.replace(/^www\./i, "").toLowerCase();
    const cleanOwn = (ownHost || "")
      .split(":")[0]
      .replace(/^www\./i, "")
      .toLowerCase();
    if (!host || (cleanOwn && host === cleanOwn)) return "Direct";
    return host;
  } catch {
    return "Direct";
  }
}

export interface VisitorRequestMeta {
  visitorHash: string;
  ipMasked: string;
  country: string;
  city: string | null;
  device: "Desktop" | "Mobile" | "Tablet" | "Bot";
  browser: string;
  os: string;
  referrer: string;
}

export function extractVisitorMeta(
  req: NextRequest,
  clientReferrer?: string | null
): VisitorRequestMeta {
  const forwarded = req.headers.get("x-forwarded-for");
  const rawIp =
    forwarded?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip")?.trim() ||
    req.headers.get("cf-connecting-ip")?.trim() ||
    "127.0.0.1";

  const ua = req.headers.get("user-agent") || "";
  const { device, browser, os } = parseUserAgent(ua);

  const rawCountry =
    req.headers.get("x-vercel-ip-country")?.trim() ||
    req.headers.get("cf-ipcountry")?.trim() ||
    "";
  const country =
    rawCountry && rawCountry !== "XX"
      ? rawCountry.toUpperCase()
      : rawIp === "127.0.0.1" || rawIp === "::1"
      ? "LOCAL"
      : "Unknown";

  let city: string | null = req.headers.get("x-vercel-ip-city")?.trim() || null;
  if (city) {
    try {
      city = decodeURIComponent(city);
    } catch {
      // keep raw
    }
  }

  const salt = process.env.ADMIN_PASSWORD?.slice(0, 8) || "toolix-telemetry";
  const visitorHash = crypto
    .createHash("sha256")
    .update(`${salt}:${rawIp}:${ua.slice(0, 120)}`)
    .digest("hex")
    .slice(0, 16);

  const refSource = clientReferrer ?? req.headers.get("referer");
  const referrer = parseReferrerHost(refSource, req.headers.get("host"));

  return {
    visitorHash,
    ipMasked: maskIp(rawIp),
    country,
    city,
    device,
    browser,
    os,
    referrer,
  };
}

export interface RecordTelemetryInput {
  type: TelemetryEventType;
  status: TelemetryEventStatus;
  meta: VisitorRequestMeta;
  path?: string;
  url?: string;
  title?: string;
  uploader?: string | null;
  thumbnail?: string | null;
  platformId?: PlatformId;
  mode?: "video" | "audio";
  qualityLabel?: string;
  ext?: string;
  filesize?: number | null;
  durationMs?: number | null;
  errorMessage?: string | null;
}

export async function recordTelemetryEvent(
  input: RecordTelemetryInput
): Promise<void> {
  if (input.type === "visit" && input.meta.device === "Bot") {
    return;
  }

  const db = await getMongoDb();
  if (!db) return;

  const now = Date.now();
  const dateKey = toDateKey(now);
  const record: TelemetryEventRecord = {
    id: crypto.randomUUID(),
    type: input.type,
    status: input.status,
    timestamp: now,
    createdAt: new Date(now),
    dateKey,
    visitorHash: input.meta.visitorHash,
    ipMasked: input.meta.ipMasked,
    country: input.meta.country,
    city: input.meta.city,
    device: input.meta.device,
    browser: input.meta.browser,
    os: input.meta.os,
    referrer: input.meta.referrer,
    path: input.path || "/",
    url: input.url,
    title: input.title ? input.title.slice(0, 200) : undefined,
    uploader: input.uploader ? input.uploader.slice(0, 100) : undefined,
    thumbnail: input.thumbnail || undefined,
    platformId: input.platformId,
    mode: input.mode,
    qualityLabel: input.qualityLabel,
    ext: input.ext,
    filesize:
      typeof input.filesize === "number" && input.filesize > 0
        ? input.filesize
        : null,
    durationMs:
      typeof input.durationMs === "number" && input.durationMs >= 0
        ? Math.round(input.durationMs)
        : null,
    errorMessage: input.errorMessage
      ? input.errorMessage.slice(0, 500)
      : undefined,
  };

  const incVisits = input.type === "visit" ? 1 : 0;
  const incExtractions = input.type === "extract" ? 1 : 0;
  const incDownloads =
    input.type === "download" && input.status === "success" ? 1 : 0;
  const incErrors = input.status === "error" ? 1 : 0;
  const incBytes =
    input.type === "download" &&
    input.status === "success" &&
    record.filesize
      ? record.filesize
      : 0;

  try {
    await Promise.all([
      db.collection("telemetry_events").insertOne(record),
      db.collection<DailyRollupRecord>("daily_rollups").updateOne(
        { _id: dateKey },
        {
          $setOnInsert: { dateKey },
          $inc: {
            visits: incVisits,
            extractions: incExtractions,
            downloads: incDownloads,
            errors: incErrors,
            bandwidthBytes: incBytes,
          },
        },
        { upsert: true }
      ),
    ]);
  } catch {
    // Non-fatal: never block user media operations if MongoDB write fails
  }
}

export interface RecordDownloadHistoryInput {
  meta: VisitorRequestMeta;
  url: string;
  title: string;
  uploader?: string | null;
  thumbnail?: string | null;
  mediaDuration?: number | null;
  platformId: PlatformId;
  mode: "video" | "audio";
  formatSelector?: string;
  ext: string;
  audioQualityArg?: string;
  qualityLabel: string;
  filename: string;
  filesize: number;
  durationMs?: number | null;
}

export async function recordDownloadHistory(
  input: RecordDownloadHistoryInput
): Promise<void> {
  const db = await getMongoDb();
  if (!db) return;

  const now = Date.now();
  const record: DownloadHistoryRecord = {
    id: crypto.randomUUID(),
    timestamp: now,
    createdAt: new Date(now),
    url: input.url,
    title: input.title.slice(0, 240),
    uploader: input.uploader ? input.uploader.slice(0, 120) : null,
    thumbnail: input.thumbnail || null,
    mediaDuration:
      typeof input.mediaDuration === "number" && input.mediaDuration > 0
        ? input.mediaDuration
        : null,
    platformId: input.platformId,
    mode: input.mode,
    formatSelector: input.formatSelector,
    ext: input.ext,
    audioQualityArg: input.audioQualityArg,
    qualityLabel: input.qualityLabel,
    filename: input.filename,
    filesize: input.filesize,
    durationMs:
      typeof input.durationMs === "number" && input.durationMs >= 0
        ? Math.round(input.durationMs)
        : null,
    visitorHash: input.meta.visitorHash,
    ipMasked: input.meta.ipMasked,
    country: input.meta.country,
    city: input.meta.city,
    device: input.meta.device,
    browser: input.meta.browser,
    os: input.meta.os,
  };

  try {
    await db.collection<DownloadHistoryRecord>("download_history").insertOne(record);
  } catch {
    // Non-fatal
  }
}

// --- Dynamic Admin Settings Cache (30s TTL, MongoDB backed) ---
let settingsCache: {
  value: DynamicAdminSettings;
  expiresAt: number;
} | null = null;

export function invalidateDynamicSettingsCache(): void {
  settingsCache = null;
}

export async function getDynamicAdminSettings(): Promise<DynamicAdminSettings> {
  const now = Date.now();
  if (settingsCache && settingsCache.expiresAt > now) {
    return settingsCache.value;
  }

  const empty: DynamicAdminSettings = {
    cookiesText: "",
    proxyUrl: "",
    updatedAt: null,
  };

  const db = await getMongoDb();
  if (!db) return empty;

  try {
    const doc = await db
      .collection<{ _id: string } & DynamicAdminSettings>("admin_settings")
      .findOne({ _id: "ytdlp_config" });
    if (doc) {
      const result: DynamicAdminSettings = {
        cookiesText: typeof doc.cookiesText === "string" ? doc.cookiesText : "",
        proxyUrl: typeof doc.proxyUrl === "string" ? doc.proxyUrl : "",
        updatedAt: typeof doc.updatedAt === "number" ? doc.updatedAt : null,
      };
      settingsCache = { value: result, expiresAt: now + 30_000 };
      return result;
    }
  } catch {
    // ignore read error
  }

  settingsCache = { value: empty, expiresAt: now + 30_000 };
  return empty;
}

export async function saveDynamicAdminSettings(
  partial: Partial<Pick<DynamicAdminSettings, "cookiesText" | "proxyUrl">>
): Promise<{ savedToMongo: boolean; settings: DynamicAdminSettings }> {
  const db = await getMongoDb();
  if (!db) {
    throw new Error(
      "MongoDB is not connected. Set MONGODB_URI in .env.local or Vercel Environment Variables to store admin settings."
    );
  }

  const current = await getDynamicAdminSettings();
  const updated: DynamicAdminSettings = {
    cookiesText:
      partial.cookiesText !== undefined
        ? partial.cookiesText
        : current.cookiesText,
    proxyUrl:
      partial.proxyUrl !== undefined
        ? partial.proxyUrl.trim()
        : current.proxyUrl,
    updatedAt: Date.now(),
  };

  await db
    .collection<{ _id: string } & DynamicAdminSettings>("admin_settings")
    .updateOne({ _id: "ytdlp_config" }, { $set: updated }, { upsert: true });

  settingsCache = { value: updated, expiresAt: Date.now() + 30_000 };
  return { savedToMongo: true, settings: updated };
}

export interface DashboardQueryOptions {
  days?: number;
  type?: string;
  status?: string;
  platform?: string;
  search?: string;
}

export interface DashboardAnalyticsPayload {
  storage: {
    mode: "mongodb" | "unconfigured";
    mongoConfigured: boolean;
    mongoConnected: boolean;
    databaseName: string;
    mongoError: string | null;
    totalEventsInWindow: number;
    totalDownloadHistoryCount: number;
  };
  kpis: {
    totalVisits: number;
    uniqueVisitors: number;
    activeVisitors15m: number;
    totalExtractions: number;
    successfulExtractions: number;
    extractionSuccessRate: number;
    totalDownloads: number;
    videoDownloads: number;
    audioDownloads: number;
    totalErrors: number;
    totalBandwidthBytes: number;
    avgExtractLatencyMs: number;
    conversionRate: number;
  };
  dailySeries: Array<{
    date: string;
    visits: number;
    extractions: number;
    downloads: number;
    errors: number;
    bandwidthBytes: number;
  }>;
  platforms: Array<{
    platformId: string;
    extractions: number;
    downloads: number;
    errors: number;
    total: number;
  }>;
  countries: Array<{ country: string; count: number }>;
  devices: Array<{ name: string; count: number }>;
  browsers: Array<{ name: string; count: number }>;
  operatingSystems: Array<{ name: string; count: number }>;
  referrers: Array<{ name: string; count: number }>;
  topMedia: Array<{
    url: string;
    title: string;
    platformId: string;
    thumbnail: string | null;
    extractions: number;
    downloads: number;
    totalBytes: number;
    lastSeen: number;
  }>;
  downloadHistory: Array<Omit<DownloadHistoryRecord, "createdAt">>;
  recentEvents: Array<Omit<TelemetryEventRecord, "createdAt">>;
  recentErrors: Array<Omit<TelemetryEventRecord, "createdAt">>;
}

export async function getDashboardAnalytics(
  opts: DashboardQueryOptions = {}
): Promise<DashboardAnalyticsPayload> {
  const days = Math.min(90, Math.max(1, Number(opts.days) || 30));
  const now = Date.now();
  const windowStart = now - days * 24 * 60 * 60 * 1000;
  const activeCutoff = now - 15 * 60 * 1000;

  const mongoConfigured = Boolean(process.env.MONGODB_URI?.trim());
  const databaseName = process.env.MONGODB_DB?.trim() || "toolix";
  const db = await getMongoDb();

  let windowEvents: Omit<TelemetryEventRecord, "createdAt">[] = [];
  let rawDownloadHistory: Omit<DownloadHistoryRecord, "createdAt">[] = [];
  let totalDownloadHistoryCount = 0;
  const rollupMap = new Map<string, DailyRollupRecord>();

  if (db) {
    const [rawDocs, rawRollups, historyDocs, historyCount] = await Promise.all([
      db
        .collection<TelemetryEventRecord>("telemetry_events")
        .find(
          { timestamp: { $gte: windowStart } },
          { projection: { _id: 0, createdAt: 0 } }
        )
        .sort({ timestamp: -1 })
        .limit(5000)
        .toArray(),
      db
        .collection<DailyRollupRecord>("daily_rollups")
        .find({
          dateKey: { $gte: toDateKey(windowStart) },
        })
        .toArray(),
      db
        .collection<DownloadHistoryRecord>("download_history")
        .find({}, { projection: { _id: 0, createdAt: 0 } })
        .sort({ timestamp: -1 })
        .limit(200)
        .toArray(),
      db.collection("download_history").countDocuments(),
    ]);

    windowEvents = rawDocs as unknown as Omit<TelemetryEventRecord, "createdAt">[];
    rawDownloadHistory = historyDocs as unknown as Omit<
      DownloadHistoryRecord,
      "createdAt"
    >[];
    totalDownloadHistoryCount = historyCount;
    for (const r of rawRollups) {
      rollupMap.set(r.dateKey, r);
    }
  }

  const dailySeries: DashboardAnalyticsPayload["dailySeries"] = [];
  for (let i = days - 1; i >= 0; i--) {
    const dKey = toDateKey(now - i * 24 * 60 * 60 * 1000);
    const r = rollupMap.get(dKey);
    dailySeries.push({
      date: dKey,
      visits: r?.visits || 0,
      extractions: r?.extractions || 0,
      downloads: r?.downloads || 0,
      errors: r?.errors || 0,
      bandwidthBytes: r?.bandwidthBytes || 0,
    });
  }

  const uniqueVisitorSet = new Set<string>();
  const active15mSet = new Set<string>();
  let eventVisits = 0;
  let eventExtractions = 0;
  let successfulExtractions = 0;
  let eventDownloads = 0;
  let videoDownloads = 0;
  let audioDownloads = 0;
  let eventErrors = 0;
  let eventBandwidth = 0;
  let extractLatencySum = 0;
  let extractLatencyCount = 0;

  const platformStats = new Map<
    string,
    { extractions: number; downloads: number; errors: number; total: number }
  >();
  const countryCounts = new Map<string, number>();
  const deviceCounts = new Map<string, number>();
  const browserCounts = new Map<string, number>();
  const osCounts = new Map<string, number>();
  const referrerCounts = new Map<string, number>();
  const mediaStats = new Map<
    string,
    {
      url: string;
      title: string;
      platformId: string;
      thumbnail: string | null;
      extractions: number;
      downloads: number;
      totalBytes: number;
      lastSeen: number;
    }
  >();

  for (const ev of windowEvents) {
    if (ev.visitorHash && ev.device !== "Bot") {
      uniqueVisitorSet.add(ev.visitorHash);
      if (ev.timestamp >= activeCutoff) {
        active15mSet.add(ev.visitorHash);
      }
    }

    if (ev.status === "error") {
      eventErrors += 1;
    }

    if (ev.type === "visit") {
      eventVisits += 1;
      countryCounts.set(ev.country, (countryCounts.get(ev.country) || 0) + 1);
      deviceCounts.set(ev.device, (deviceCounts.get(ev.device) || 0) + 1);
      browserCounts.set(ev.browser, (browserCounts.get(ev.browser) || 0) + 1);
      osCounts.set(ev.os, (osCounts.get(ev.os) || 0) + 1);
      referrerCounts.set(
        ev.referrer,
        (referrerCounts.get(ev.referrer) || 0) + 1
      );
    } else if (ev.type === "extract") {
      eventExtractions += 1;
      if (ev.status === "success") {
        successfulExtractions += 1;
        if (typeof ev.durationMs === "number" && ev.durationMs > 0) {
          extractLatencySum += ev.durationMs;
          extractLatencyCount += 1;
        }
      }
    } else if (ev.type === "download" && ev.status === "success") {
      eventDownloads += 1;
      if (ev.mode === "audio") audioDownloads += 1;
      else videoDownloads += 1;
      if (ev.filesize) eventBandwidth += ev.filesize;
    }

    if (ev.type !== "visit" && ev.device !== "Bot") {
      if (!countryCounts.has(ev.country)) {
        countryCounts.set(ev.country, 1);
      }
    }

    if (ev.platformId) {
      const p = platformStats.get(ev.platformId) || {
        extractions: 0,
        downloads: 0,
        errors: 0,
        total: 0,
      };
      if (ev.type === "extract") p.extractions += 1;
      if (ev.type === "download" && ev.status === "success") p.downloads += 1;
      if (ev.status === "error") p.errors += 1;
      p.total += 1;
      platformStats.set(ev.platformId, p);
    }

    if (
      ev.url &&
      (ev.type === "extract" || ev.type === "download") &&
      ev.status === "success"
    ) {
      const existing = mediaStats.get(ev.url) || {
        url: ev.url,
        title: ev.title || ev.url,
        platformId: ev.platformId || "universal",
        thumbnail: ev.thumbnail || null,
        extractions: 0,
        downloads: 0,
        totalBytes: 0,
        lastSeen: ev.timestamp,
      };
      if (ev.title && existing.title === existing.url) existing.title = ev.title;
      if (ev.thumbnail && !existing.thumbnail) existing.thumbnail = ev.thumbnail;
      if (ev.type === "extract") existing.extractions += 1;
      if (ev.type === "download") {
        existing.downloads += 1;
        existing.totalBytes += ev.filesize || 0;
      }
      if (ev.timestamp > existing.lastSeen) existing.lastSeen = ev.timestamp;
      mediaStats.set(ev.url, existing);
    }
  }

  const rollupTotals = dailySeries.reduce(
    (acc, d) => {
      acc.visits += d.visits;
      acc.extractions += d.extractions;
      acc.downloads += d.downloads;
      acc.errors += d.errors;
      acc.bandwidthBytes += d.bandwidthBytes;
      return acc;
    },
    { visits: 0, extractions: 0, downloads: 0, errors: 0, bandwidthBytes: 0 }
  );

  const totalVisits = Math.max(rollupTotals.visits, eventVisits);
  const totalExtractions = Math.max(rollupTotals.extractions, eventExtractions);
  const totalDownloads = Math.max(rollupTotals.downloads, eventDownloads);
  const totalErrors = Math.max(rollupTotals.errors, eventErrors);
  const totalBandwidthBytes = Math.max(
    rollupTotals.bandwidthBytes,
    eventBandwidth
  );

  const extractionSuccessRate =
    eventExtractions > 0
      ? Math.round((successfulExtractions / eventExtractions) * 1000) / 10
      : 100;

  const conversionBase = Math.max(totalVisits, uniqueVisitorSet.size, 1);
  const conversionRate =
    totalVisits > 0 || totalExtractions > 0
      ? Math.min(100, Math.round((totalDownloads / conversionBase) * 1000) / 10)
      : 0;

  const toSortedList = (map: Map<string, number>, limit = 8) =>
    Array.from(map.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, limit);

  const typeFilter = opts.type && opts.type !== "all" ? opts.type : null;
  const statusFilter =
    opts.status && opts.status !== "all" ? opts.status : null;
  const platformFilter =
    opts.platform && opts.platform !== "all" ? opts.platform : null;
  const q = opts.search?.trim().toLowerCase() || "";

  const filteredEvents = windowEvents
    .filter((ev) => {
      if (typeFilter && ev.type !== typeFilter) return false;
      if (statusFilter && ev.status !== statusFilter) return false;
      if (platformFilter && ev.platformId !== platformFilter) return false;
      if (q) {
        const hay = [
          ev.title,
          ev.url,
          ev.uploader,
          ev.platformId,
          ev.country,
          ev.city,
          ev.qualityLabel,
          ev.errorMessage,
          ev.ipMasked,
          ev.referrer,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .slice(0, 150);

  const filteredDownloadHistory = rawDownloadHistory.filter((item) => {
    if (platformFilter && item.platformId !== platformFilter) return false;
    if (q) {
      const hay = [
        item.title,
        item.url,
        item.uploader,
        item.platformId,
        item.qualityLabel,
        item.filename,
        item.country,
        item.city,
        item.ipMasked,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const recentErrors = windowEvents
    .filter((ev) => ev.status === "error")
    .slice(0, 40);

  return {
    storage: {
      mode: db ? "mongodb" : "unconfigured",
      mongoConfigured,
      mongoConnected: Boolean(db),
      databaseName,
      mongoError: mongoConfigured && !db ? lastMongoError : null,
      totalEventsInWindow: windowEvents.length,
      totalDownloadHistoryCount,
    },
    kpis: {
      totalVisits,
      uniqueVisitors: uniqueVisitorSet.size,
      activeVisitors15m: active15mSet.size,
      totalExtractions,
      successfulExtractions,
      extractionSuccessRate,
      totalDownloads,
      videoDownloads,
      audioDownloads,
      totalErrors,
      totalBandwidthBytes,
      avgExtractLatencyMs:
        extractLatencyCount > 0
          ? Math.round(extractLatencySum / extractLatencyCount)
          : 0,
      conversionRate,
    },
    dailySeries,
    platforms: Array.from(platformStats.entries())
      .map(([platformId, v]) => ({ platformId, ...v }))
      .sort((a, b) => b.total - a.total),
    countries: Array.from(countryCounts.entries())
      .map(([country, count]) => ({ country, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 10),
    devices: toSortedList(deviceCounts, 5),
    browsers: toSortedList(browserCounts, 6),
    operatingSystems: toSortedList(osCounts, 6),
    referrers: toSortedList(referrerCounts, 8),
    topMedia: Array.from(mediaStats.values())
      .sort((a, b) => b.downloads - a.downloads || b.extractions - a.extractions)
      .slice(0, 8),
    downloadHistory: filteredDownloadHistory,
    recentEvents: filteredEvents,
    recentErrors,
  };
}

export async function deleteDownloadHistoryItem(id: string): Promise<void> {
  const db = await getMongoDb();
  if (!db || !id) return;
  await db.collection("download_history").deleteOne({ id });
}

export async function clearAllTelemetryData(
  scope: "all" | "events" | "downloads" = "all"
): Promise<void> {
  const db = await getMongoDb();
  if (!db) return;

  const ops: Promise<unknown>[] = [];
  if (scope === "all" || scope === "events") {
    ops.push(
      db.collection("telemetry_events").deleteMany({}),
      db.collection("daily_rollups").deleteMany({})
    );
  }
  if (scope === "all" || scope === "downloads") {
    ops.push(db.collection("download_history").deleteMany({}));
  }
  await Promise.all(ops);
}
