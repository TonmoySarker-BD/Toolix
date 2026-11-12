import crypto from "crypto";
import net from "net";
import { Db, MongoClient } from "mongodb";
import { NextRequest } from "next/server";
import { PlatformId } from "./platforms";

export const RETENTION_DAYS = 90;
const RETENTION_SECONDS = RETENTION_DAYS * 24 * 60 * 60; // 90 days (7,776,000s)
const RETENTION_MS = RETENTION_SECONDS * 1000;
const AUTO_CLEANUP_INTERVAL_MS = 6 * 60 * 60 * 1000; // Run active sweep every 6 hours
const SESSION_GROUP_GAP_MS = 30 * 60 * 1000; // 30m user journey window

export type TelemetryEventType = "visit" | "extract" | "download";
export type TelemetryEventStatus = "success" | "error";

export interface ErrorDebugDetails {
  errorCode: string;
  rawError: string;
  stderr?: string;
  warnings?: string[];
  formatSelector?: string;
  commandArgs?: string;
  authSource?: string;
  cookiesRotated?: boolean;
  retriedHls?: boolean;
  ytDlpVersion?: string;
  ffmpegReady?: boolean;
  runtimeEnv?: string;
}

export interface TelemetryEventDoc {
  id: string;
  type: TelemetryEventType;
  status: TelemetryEventStatus;
  timestamp: number;
  createdAt: Date;
  dateKey: string;
  visitorHash: string;
  ip: string;
  ipv4?: string;
  ipv6?: string;
  ipMasked?: string; // legacy fallback only
  country: string;
  region?: string;
  city?: string;
  timezone?: string;
  language?: string;
  screen?: string;
  network?: string;
  device: "Desktop" | "Mobile" | "Tablet" | "Bot";
  browser: string;
  os: string;
  userAgent?: string;
  referrer?: string;
  referrerUrl?: string;
  path?: string;
  url?: string;
  title?: string;
  uploader?: string;
  thumbnail?: string;
  platformId?: PlatformId;
  mode?: "video" | "audio";
  formatSelector?: string;
  audioQualityArg?: string;
  qualityLabel?: string;
  ext?: string;
  filesize?: number;
  durationMs?: number;
  errorMessage?: string;
  errorDetails?: ErrorDebugDetails;
}

export interface DownloadHistoryDoc {
  id: string;
  timestamp: number;
  createdAt: Date;
  url: string;
  title: string;
  uploader?: string;
  thumbnail?: string;
  mediaDuration?: number;
  platformId: PlatformId;
  mode: "video" | "audio";
  formatSelector?: string;
  ext: string;
  audioQualityArg?: string;
  qualityLabel: string;
  filename: string;
  filesize: number;
  durationMs?: number;
  visitorHash: string;
  ip: string;
  ipv4?: string;
  ipv6?: string;
  ipMasked?: string; // legacy fallback only
  country: string;
  region?: string;
  city?: string;
  timezone?: string;
  device: "Desktop" | "Mobile" | "Tablet" | "Bot";
  browser: string;
  os: string;
}

export interface DailyRollupRecord {
  _id: string; // YYYY-MM-DD
  dateKey: string;
  updatedAt?: Date;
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

// --- Clean Lean API Response DTOs ---

export interface CleanActivityItem {
  id: string;
  type: TelemetryEventType;
  status: TelemetryEventStatus;
  timestamp: number;
  visitorHash?: string;
  ip: string;
  ipv4?: string;
  ipv6?: string;
  country: string;
  region?: string;
  city?: string;
  timezone?: string;
  language?: string;
  screen?: string;
  network?: string;
  device: "Desktop" | "Mobile" | "Tablet" | "Bot";
  browser: string;
  os: string;
  userAgent?: string;
  referrer?: string;
  referrerUrl?: string;
  path?: string;
  url?: string;
  title?: string;
  uploader?: string;
  thumbnail?: string;
  platformId?: PlatformId;
  mode?: "video" | "audio";
  formatSelector?: string;
  audioQualityArg?: string;
  qualityLabel?: string;
  ext?: string;
  filesize?: number;
  durationMs?: number;
  errorMessage?: string;
  errorDetails?: ErrorDebugDetails;
}

export interface UserActivitySession {
  sessionId: string;
  startedAt: number;
  latestAt: number;
  visitorHash: string;
  ip: string;
  ipv4?: string;
  ipv6?: string;
  country: string;
  region?: string;
  city?: string;
  timezone?: string;
  language?: string;
  screen?: string;
  network?: string;
  device: "Desktop" | "Mobile" | "Tablet" | "Bot";
  browser: string;
  os: string;
  referrer?: string;
  referrerUrl?: string;
  entryPath?: string;
  overallStatus: TelemetryEventStatus;
  hasError: boolean;
  counts: {
    total: number;
    visits: number;
    extracts: number;
    downloads: number;
    errors: number;
  };
  primaryMedia?: {
    url: string;
    title?: string;
    uploader?: string;
    thumbnail?: string;
    platformId?: PlatformId;
    mode?: "video" | "audio";
    formatSelector?: string;
    audioQualityArg?: string;
    qualityLabel?: string;
    ext?: string;
    filesize?: number;
    durationMs?: number;
  };
  latestError?: string;
  latestErrorEventId?: string;
  steps: CleanActivityItem[];
}

export interface CleanDownloadItem {
  id: string;
  timestamp: number;
  url: string;
  title: string;
  uploader?: string;
  thumbnail?: string;
  mediaDuration?: number;
  platformId: PlatformId;
  mode: "video" | "audio";
  formatSelector?: string;
  ext: string;
  audioQualityArg?: string;
  qualityLabel: string;
  filename: string;
  filesize: number;
  durationMs?: number;
  ip: string;
  ipv4?: string;
  ipv6?: string;
  country: string;
  region?: string;
  city?: string;
  timezone?: string;
  device: "Desktop" | "Mobile" | "Tablet" | "Bot";
  browser: string;
  os: string;
}

export interface AdminSummaryPayload {
  updatedAt: number;
  retentionDays: number;
  lastRetentionSweepAt: number | null;
  db: {
    connected: boolean;
    name: string;
    error?: string;
  };
  counts: {
    activeNow: number;
    downloads: number;
    errors: number;
  };
}

export interface AdminOverviewPayload {
  windowDays: number;
  updatedAt: number;
  kpis: {
    visits: number;
    uniqueVisitors: number;
    activeNow: number;
    extractions: number;
    extractSuccessRate: number;
    downloads: number;
    videoDownloads: number;
    audioDownloads: number;
    errors: number;
    bandwidthBytes: number;
    avgLatencyMs: number;
  };
  timeline: Array<{
    date: string;
    visits: number;
    extractions: number;
    downloads: number;
    errors: number;
    bytes: number;
  }>;
  platforms: Array<{
    id: string;
    extractions: number;
    downloads: number;
    errors: number;
  }>;
  audience: {
    countries: Array<{ code: string; count: number }>;
    devices: Array<{ name: string; count: number }>;
    browsers: Array<{ name: string; count: number }>;
    os: Array<{ name: string; count: number }>;
    referrers: Array<{ name: string; count: number }>;
  };
  topMedia: Array<{
    url: string;
    title: string;
    platformId: string;
    thumbnail?: string;
    extractions: number;
    downloads: number;
    bytes: number;
    lastSeen: number;
  }>;
}

export interface AdminActivityPayload {
  updatedAt: number;
  page: number;
  pageSize: number;
  totalPages: number;
  totalItems: number;
  totalEvents: number;
  totalSessions: number;
  totalDownloads: number;
  totalErrorEvents: number;
  sessions: UserActivitySession[];
  events: CleanActivityItem[];
  downloads: CleanDownloadItem[];
}

export interface AdminErrorsPayload {
  updatedAt: number;
  page: number;
  pageSize: number;
  totalPages: number;
  total: number;
  extractErrors: number;
  downloadErrors: number;
  byPlatform: Array<{ id: string; count: number }>;
  errors: CleanActivityItem[];
}

declare global {
  // eslint-disable-next-line no-var
  var __toolixMongoClientPromise: Promise<MongoClient> | undefined;
  // eslint-disable-next-line no-var
  var __toolixMongoIndexesReady: boolean | undefined;
  // eslint-disable-next-line no-var
  var __toolixLastRetentionSweepAt: number | undefined;
}

let lastMongoError: string | null = null;
const recentVisitDedup = new Map<string, number>();

function stripEmpty<T extends object>(obj: T): T {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined && v !== null && v !== "") {
      out[k] = v;
    }
  }
  return out as T;
}

function cleanMediaTitle(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  let t = raw.trim();
  if (!t) return undefined;
  t = t.replace(
    /^[\d.,KkMmBb]+\s+views?\s*[·•|-]\s*[\d.,KkMmBb]+\s+reactions?\s*\|\s*/i,
    ""
  );
  return t.slice(0, 160);
}

function toDateKey(ts: number): string {
  return new Date(ts).toISOString().slice(0, 10);
}

export async function runAutoRetentionCleanup(force = false): Promise<{
  ran: boolean;
  deletedEvents: number;
  deletedDownloads: number;
  deletedRollups: number;
}> {
  const now = Date.now();
  const lastRun = globalThis.__toolixLastRetentionSweepAt || 0;
  if (!force && now - lastRun < AUTO_CLEANUP_INTERVAL_MS) {
    return {
      ran: false,
      deletedEvents: 0,
      deletedDownloads: 0,
      deletedRollups: 0,
    };
  }

  const db = await getMongoDb(true);
  if (!db) {
    return {
      ran: false,
      deletedEvents: 0,
      deletedDownloads: 0,
      deletedRollups: 0,
    };
  }

  globalThis.__toolixLastRetentionSweepAt = now;
  const cutoffTs = now - RETENTION_MS;
  const cutoffDateKey = toDateKey(cutoffTs);

  try {
    const [evRes, dlRes, rollupRes] = await Promise.all([
      db
        .collection("telemetry_events")
        .deleteMany({ timestamp: { $lt: cutoffTs } }),
      db
        .collection("download_history")
        .deleteMany({ timestamp: { $lt: cutoffTs } }),
      db
        .collection("daily_rollups")
        .deleteMany({ dateKey: { $lt: cutoffDateKey } }),
    ]);

    return {
      ran: true,
      deletedEvents: evRes.deletedCount || 0,
      deletedDownloads: dlRes.deletedCount || 0,
      deletedRollups: rollupRes.deletedCount || 0,
    };
  } catch {
    return {
      ran: false,
      deletedEvents: 0,
      deletedDownloads: 0,
      deletedRollups: 0,
    };
  }
}

export async function getMongoDb(skipSweep = false): Promise<Db | null> {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) return null;

  try {
    if (!globalThis.__toolixMongoClientPromise) {
      const client = new MongoClient(uri, {
        maxPoolSize: 5,
        minPoolSize: 0,
        maxIdleTimeMS: 20000,
        connectTimeoutMS: 5000,
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 15000,
        ignoreUndefined: true,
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
        // 90-day native MongoDB TTL indexes across all telemetry & history collections
        db
          .collection("telemetry_events")
          .createIndex(
            { createdAt: 1 },
            {
              expireAfterSeconds: RETENTION_SECONDS,
              name: "ttl_90d_events",
              background: true,
            }
          )
          .catch(() => {}),
        db
          .collection("telemetry_events")
          .createIndex({ timestamp: -1 }, { background: true })
          .catch(() => {}),
        db
          .collection("telemetry_events")
          .createIndex({ status: 1, timestamp: -1 }, { background: true })
          .catch(() => {}),
        db
          .collection("download_history")
          .createIndex(
            { createdAt: 1 },
            {
              expireAfterSeconds: RETENTION_SECONDS,
              name: "ttl_90d_downloads",
              background: true,
            }
          )
          .catch(() => {}),
        db
          .collection("download_history")
          .createIndex({ timestamp: -1 }, { background: true })
          .catch(() => {}),
        db
          .collection("download_history")
          .createIndex({ id: 1 }, { unique: true, background: true })
          .catch(() => {}),
        db
          .collection("daily_rollups")
          .createIndex(
            { updatedAt: 1 },
            {
              expireAfterSeconds: RETENTION_SECONDS,
              name: "ttl_90d_rollups",
              background: true,
            }
          )
          .catch(() => {}),
      ]).catch(() => {});
    }

    // Trigger non-blocking 90-day retention sweep every 6 hours
    if (!skipSweep) {
      const lastRun = globalThis.__toolixLastRetentionSweepAt || 0;
      if (Date.now() - lastRun >= AUTO_CLEANUP_INTERVAL_MS) {
        void runAutoRetentionCleanup(false);
      }
    }

    return db;
  } catch (err: unknown) {
    lastMongoError =
      err instanceof Error ? err.message : "MongoDB connection failed";
    return null;
  }
}

// --- Dual-Stack IPv4 + IPv6 Extraction & Validation ---

function cleanCandidateIp(raw?: string | null): string | null {
  if (!raw) return null;
  let s = raw.trim();
  if (!s || s.toLowerCase() === "unknown") return null;

  // Bracketed IPv6 with optional port: [2001:db8::1]:443
  if (s.startsWith("[")) {
    const closeIdx = s.indexOf("]");
    if (closeIdx > 1) {
      s = s.slice(1, closeIdx);
    }
  } else if (s.startsWith("::ffff:")) {
    const mapped = s.slice(7);
    if (net.isIP(mapped) === 4) return mapped;
  } else if (/^\d{1,3}(\.\d{1,3}){3}:\d+$/.test(s)) {
    // IPv4 with port: 182.252.76.247:54321
    s = s.split(":")[0];
  }

  // Strip IPv6 zone index (%eth0)
  const zoneIdx = s.indexOf("%");
  if (zoneIdx > 0) {
    s = s.slice(0, zoneIdx);
  }

  return net.isIP(s) ? s : null;
}

function isLoopbackOrPrivateIp(ip: string): boolean {
  if (ip === "127.0.0.1" || ip === "::1" || ip === "0.0.0.0") return true;
  if (ip.startsWith("10.") || ip.startsWith("192.168.")) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(ip)) return true;
  if (/^(fc|fd|fe80):/i.test(ip)) return true;
  return false;
}

function extractDualStackIps(
  req: NextRequest,
  bodyIps?: { ipv4?: string | null; ipv6?: string | null }
): { ip: string; ipv4?: string; ipv6?: string } {
  const candidates: string[] = [];

  const headerOrder = [
    "cf-connecting-ip",
    "x-real-ip",
    "x-vercel-forwarded-for",
    "x-forwarded-for",
    "x-client-ip",
    "true-client-ip",
    "fastly-client-ip",
  ];

  for (const h of headerOrder) {
    const val = req.headers.get(h);
    if (!val) continue;
    for (const part of val.split(",")) {
      const cleaned = cleanCandidateIp(part);
      if (cleaned) candidates.push(cleaned);
    }
  }

  let serverIpv4: string | undefined;
  let serverIpv6: string | undefined;
  let fallbackLoopbackIpv4: string | undefined;
  let fallbackLoopbackIpv6: string | undefined;

  for (const c of candidates) {
    const fam = net.isIP(c);
    if (fam === 4) {
      if (!isLoopbackOrPrivateIp(c) && !serverIpv4) serverIpv4 = c;
      else if (!fallbackLoopbackIpv4) fallbackLoopbackIpv4 = c;
    } else if (fam === 6) {
      if (!isLoopbackOrPrivateIp(c) && !serverIpv6) serverIpv6 = c;
      else if (!fallbackLoopbackIpv6) fallbackLoopbackIpv6 = c;
    }
  }

  // Client-reported dual-stack public IPs (fills missing IPv4 or IPv6 family, or replaces localhost 127.0.0.1/::1)
  const rawClientV4 =
    bodyIps?.ipv4 || req.headers.get("x-client-ipv4") || undefined;
  const rawClientV6 =
    bodyIps?.ipv6 || req.headers.get("x-client-ipv6") || undefined;

  const clientV4 = cleanCandidateIp(rawClientV4);
  const clientV6 = cleanCandidateIp(rawClientV6);

  const validClientV4 =
    clientV4 && net.isIP(clientV4) === 4 && !isLoopbackOrPrivateIp(clientV4)
      ? clientV4
      : undefined;
  const validClientV6 =
    clientV6 && net.isIP(clientV6) === 6 && !isLoopbackOrPrivateIp(clientV6)
      ? clientV6
      : undefined;

  const ipv4 = serverIpv4 || validClientV4 || fallbackLoopbackIpv4;
  const ipv6 =
    serverIpv6 ||
    validClientV6 ||
    (!ipv4 ? fallbackLoopbackIpv6 : undefined);

  const ip = ipv4 || ipv6 || "127.0.0.1";
  return { ip, ipv4, ipv6 };
}

function parseUserAgent(ua: string): {
  device: "Desktop" | "Mobile" | "Tablet" | "Bot";
  browser: string;
  os: string;
} {
  const lower = ua.toLowerCase();

  let device: "Desktop" | "Mobile" | "Tablet" | "Bot" = "Desktop";
  if (/bot|crawler|spider|slurp|bingpreview|headless|curl|wget|python/i.test(lower)) {
    device = "Bot";
  } else if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(lower)) {
    device = "Tablet";
  } else if (/mobile|iphone|ipod|android|blackberry|iemobile|opera mini/i.test(lower)) {
    device = "Mobile";
  }

  const pickVer = (re: RegExp, label: string): string => {
    const m = ua.match(re);
    return m?.[1] ? `${label} ${m[1]}` : label;
  };

  let browser = "Other";
  if (/edg\//i.test(ua)) browser = pickVer(/Edg\/(\d+)/i, "Edge");
  else if (/opr\/|opera/i.test(ua)) browser = pickVer(/(?:OPR|Opera)\/(\d+)/i, "Opera");
  else if (/samsungbrowser\//i.test(ua)) browser = pickVer(/SamsungBrowser\/(\d+)/i, "Samsung");
  else if (/firefox\/|fxios\//i.test(ua)) browser = pickVer(/(?:Firefox|FxiOS)\/(\d+)/i, "Firefox");
  else if (/crios\//i.test(ua)) browser = pickVer(/CriOS\/(\d+)/i, "Chrome");
  else if (/chrome\/|chromium\//i.test(ua)) browser = pickVer(/(?:Chrome|Chromium)\/(\d+)/i, "Chrome");
  else if (/version\/(\d+).*safari/i.test(ua)) browser = pickVer(/Version\/(\d+)/i, "Safari");
  else if (/safari\//i.test(ua)) browser = "Safari";

  let os = "Other";
  if (/windows nt 10\.0/i.test(ua)) os = "Windows 10/11";
  else if (/windows nt/i.test(ua)) os = "Windows";
  else if (/android\s+([\d.]+)/i.test(ua)) {
    const m = ua.match(/Android\s+(\d+(?:\.\d+)?)/i);
    os = m?.[1] ? `Android ${m[1]}` : "Android";
  } else if (/iphone|ipad|ipod/i.test(ua)) {
    const m = ua.match(/OS\s+(\d+)[._](\d+)/i);
    os = m ? `iOS ${m[1]}.${m[2]}` : "iOS";
  } else if (/mac os x/i.test(ua)) {
    const m = ua.match(/Mac OS X\s+(\d+)[._](\d+)/i);
    os = m ? `macOS ${m[1]}.${m[2]}` : "macOS";
  } else if (/linux/i.test(ua)) {
    os = "Linux";
  }

  return { device, browser, os };
}

function parseReferrerInfo(
  rawRef?: string | null,
  currentHost?: string | null
): { host: string; fullUrl?: string } {
  if (!rawRef) return { host: "Direct" };
  try {
    const parsed = new URL(rawRef);
    const host = parsed.hostname.replace(/^www\./i, "").toLowerCase();
    const selfHost = (currentHost || "")
      .split(":")[0]
      .replace(/^www\./i, "")
      .toLowerCase();
    if (!host || (selfHost && host === selfHost)) {
      return { host: "Direct" };
    }
    return { host, fullUrl: rawRef.slice(0, 280) };
  } catch {
    return { host: "Direct" };
  }
}

export interface VisitorRequestMeta {
  visitorHash: string;
  ip: string;
  ipv4?: string;
  ipv6?: string;
  country: string;
  region?: string;
  city?: string;
  timezone?: string;
  language?: string;
  screen?: string;
  network?: string;
  device: "Desktop" | "Mobile" | "Tablet" | "Bot";
  browser: string;
  os: string;
  userAgent?: string;
  referrer: string;
  referrerUrl?: string;
}

export interface ClientExtraTelemetry {
  referrer?: string | null;
  ipv4?: string | null;
  ipv6?: string | null;
  timezone?: string | null;
  language?: string | null;
  screen?: string | null;
  network?: string | null;
}

export function extractVisitorMeta(
  req: NextRequest,
  clientExtra?: string | ClientExtraTelemetry | null
): VisitorRequestMeta {
  const extra: ClientExtraTelemetry =
    typeof clientExtra === "string"
      ? { referrer: clientExtra }
      : clientExtra || {};

  const { ip, ipv4, ipv6 } = extractDualStackIps(req, {
    ipv4: extra.ipv4,
    ipv6: extra.ipv6,
  });

  const ua = (req.headers.get("user-agent") || "").trim();
  const { device, browser, os } = parseUserAgent(ua);

  const rawCountry =
    req.headers.get("x-vercel-ip-country") ||
    req.headers.get("cf-ipcountry") ||
    req.headers.get("x-country-code") ||
    "";
  const country =
    rawCountry && rawCountry !== "XX" && rawCountry !== "T1"
      ? rawCountry.toUpperCase()
      : ip === "127.0.0.1" || ip === "::1"
      ? "LOCAL"
      : "Unknown";

  const rawRegion = req.headers.get("x-vercel-ip-country-region")?.trim();
  const region = rawRegion ? rawRegion.slice(0, 32) : undefined;

  let city: string | undefined =
    req.headers.get("x-vercel-ip-city")?.trim() || undefined;
  if (city) {
    try {
      city = decodeURIComponent(city);
    } catch {
      // keep raw
    }
  }

  const rawTz =
    extra.timezone ||
    req.headers.get("x-client-tz") ||
    req.headers.get("x-vercel-ip-timezone") ||
    undefined;
  const timezone = rawTz ? rawTz.trim().slice(0, 48) : undefined;

  const rawLang =
    extra.language ||
    req.headers.get("x-client-lang") ||
    req.headers.get("accept-language")?.split(",")[0] ||
    undefined;
  const language = rawLang ? rawLang.trim().slice(0, 24) : undefined;

  const rawScreen =
    extra.screen || req.headers.get("x-client-screen") || undefined;
  const screen = rawScreen ? rawScreen.trim().slice(0, 32) : undefined;

  const rawNet = extra.network || req.headers.get("x-client-net") || undefined;
  const network = rawNet ? rawNet.trim().slice(0, 24) : undefined;

  const stableIpSeed = ipv4 || ipv6 || ip;
  const salt = process.env.ADMIN_PASSWORD?.slice(0, 8) || "toolix-telemetry";
  const visitorHash = crypto
    .createHash("sha256")
    .update(`${salt}:${stableIpSeed}:${ua.slice(0, 120)}`)
    .digest("hex")
    .slice(0, 16);

  const refSource = extra.referrer ?? req.headers.get("referer");
  const refParsed = parseReferrerInfo(refSource, req.headers.get("host"));

  return {
    visitorHash,
    ip,
    ipv4,
    ipv6,
    country,
    region,
    city,
    timezone,
    language,
    screen,
    network,
    device,
    browser,
    os,
    userAgent: ua ? ua.slice(0, 280) : undefined,
    referrer: refParsed.host,
    referrerUrl: refParsed.fullUrl,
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
  formatSelector?: string;
  audioQualityArg?: string;
  qualityLabel?: string;
  ext?: string;
  filesize?: number | null;
  durationMs?: number | null;
  errorMessage?: string | null;
  errorDetails?: ErrorDebugDetails | null;
}

export async function recordTelemetryEvent(
  input: RecordTelemetryInput
): Promise<void> {
  if (input.type === "visit" && input.meta.device === "Bot") {
    return;
  }

  const now = Date.now();
  if (input.type === "visit") {
    const dedupKey = `${input.meta.visitorHash}:${input.path || "/"}`;
    const lastTs = recentVisitDedup.get(dedupKey);
    if (lastTs && now - lastTs < 60_000) {
      return;
    }
    recentVisitDedup.set(dedupKey, now);
    if (recentVisitDedup.size > 2000) {
      for (const [k, t] of recentVisitDedup) {
        if (now - t > 60_000) recentVisitDedup.delete(k);
      }
    }
  }

  const db = await getMongoDb();
  if (!db) return;

  const dateKey = toDateKey(now);
  const cleanedErrorDetails = input.errorDetails
    ? stripEmpty<ErrorDebugDetails>({
        errorCode: input.errorDetails.errorCode,
        rawError: input.errorDetails.rawError.slice(0, 800),
        stderr: input.errorDetails.stderr
          ? input.errorDetails.stderr.slice(0, 4000)
          : undefined,
        warnings:
          input.errorDetails.warnings && input.errorDetails.warnings.length > 0
            ? input.errorDetails.warnings.slice(0, 10)
            : undefined,
        formatSelector: input.errorDetails.formatSelector?.slice(0, 320),
        commandArgs: input.errorDetails.commandArgs?.slice(0, 600),
        authSource: input.errorDetails.authSource,
        cookiesRotated: input.errorDetails.cookiesRotated || undefined,
        retriedHls: input.errorDetails.retriedHls || undefined,
        ytDlpVersion: input.errorDetails.ytDlpVersion,
        ffmpegReady: input.errorDetails.ffmpegReady,
        runtimeEnv: input.errorDetails.runtimeEnv,
      })
    : undefined;

  const record = stripEmpty<TelemetryEventDoc>({
    id: crypto.randomUUID(),
    type: input.type,
    status: input.status,
    timestamp: now,
    createdAt: new Date(now),
    dateKey,
    visitorHash: input.meta.visitorHash,
    ip: input.meta.ip,
    ipv4: input.meta.ipv4,
    ipv6: input.meta.ipv6,
    country: input.meta.country,
    region: input.meta.region,
    city: input.meta.city,
    timezone: input.meta.timezone,
    language: input.meta.language,
    screen: input.meta.screen,
    network: input.meta.network,
    device: input.meta.device,
    browser: input.meta.browser,
    os: input.meta.os,
    userAgent: input.meta.userAgent,
    referrer: input.meta.referrer || undefined,
    referrerUrl: input.meta.referrerUrl,
    path: input.path || "/",
    url: input.url,
    title: cleanMediaTitle(input.title),
    uploader: input.uploader ? input.uploader.trim().slice(0, 100) : undefined,
    thumbnail: input.thumbnail || undefined,
    platformId: input.platformId,
    mode: input.mode,
    formatSelector: input.formatSelector?.slice(0, 320),
    audioQualityArg: input.audioQualityArg,
    qualityLabel: input.qualityLabel,
    ext: input.ext,
    filesize:
      typeof input.filesize === "number" && input.filesize > 0
        ? input.filesize
        : undefined,
    durationMs:
      typeof input.durationMs === "number" && input.durationMs >= 0
        ? Math.round(input.durationMs)
        : undefined,
    errorMessage: input.errorMessage
      ? input.errorMessage.trim().slice(0, 600)
      : undefined,
    errorDetails: cleanedErrorDetails,
  });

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
          $set: { updatedAt: new Date(now) },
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
    // Non-fatal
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
  const record = stripEmpty<DownloadHistoryDoc>({
    id: crypto.randomUUID(),
    timestamp: now,
    createdAt: new Date(now),
    url: input.url,
    title: cleanMediaTitle(input.title) || "Media Download",
    uploader: input.uploader ? input.uploader.trim().slice(0, 120) : undefined,
    thumbnail: input.thumbnail || undefined,
    mediaDuration:
      typeof input.mediaDuration === "number" && input.mediaDuration > 0
        ? input.mediaDuration
        : undefined,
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
        : undefined,
    visitorHash: input.meta.visitorHash,
    ip: input.meta.ip,
    ipv4: input.meta.ipv4,
    ipv6: input.meta.ipv6,
    country: input.meta.country,
    region: input.meta.region,
    city: input.meta.city,
    timezone: input.meta.timezone,
    device: input.meta.device,
    browser: input.meta.browser,
    os: input.meta.os,
  });

  try {
    await db.collection("download_history").insertOne(record);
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

  const fallback: DynamicAdminSettings = {
    cookiesText: "",
    proxyUrl: "",
    updatedAt: null,
  };

  const db = await getMongoDb(true);
  if (!db) return fallback;

  try {
    const doc = await db
      .collection<{ _id: string } & Partial<DynamicAdminSettings>>(
        "admin_settings"
      )
      .findOne({ _id: "ytdlp_config" });

    const resolved: DynamicAdminSettings = {
      cookiesText: typeof doc?.cookiesText === "string" ? doc.cookiesText : "",
      proxyUrl: typeof doc?.proxyUrl === "string" ? doc.proxyUrl : "",
      updatedAt: typeof doc?.updatedAt === "number" ? doc.updatedAt : null,
    };

    settingsCache = { value: resolved, expiresAt: now + 30_000 };
    return resolved;
  } catch {
    return fallback;
  }
}

export async function saveDynamicAdminSettings(
  partial: Partial<Pick<DynamicAdminSettings, "cookiesText" | "proxyUrl">>
): Promise<{ savedToMongo: boolean; settings: DynamicAdminSettings }> {
  const db = await getMongoDb(true);
  if (!db) {
    throw new Error(
      "MongoDB is not connected. Set MONGODB_URI in .env or Vercel Environment Variables to store admin settings."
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

// --- Clean DTO Serializers ---

function inferIpFamilies(doc: {
  ip?: string;
  ipv4?: string;
  ipv6?: string;
  ipMasked?: string;
}): { ip: string; ipv4?: string; ipv6?: string } {
  const primary = doc.ip || doc.ipv4 || doc.ipv6 || doc.ipMasked || "127.0.0.1";
  let ipv4 = doc.ipv4;
  let ipv6 = doc.ipv6;

  if (!ipv4 && doc.ip && net.isIP(doc.ip) === 4) {
    ipv4 = doc.ip;
  }
  if (!ipv6 && doc.ip && net.isIP(doc.ip) === 6) {
    ipv6 = doc.ip;
  }
  return { ip: primary, ipv4, ipv6 };
}

function toCleanActivityItem(doc: TelemetryEventDoc): CleanActivityItem {
  const { ip, ipv4, ipv6 } = inferIpFamilies(doc);
  return stripEmpty<CleanActivityItem>({
    id: doc.id,
    type: doc.type,
    status: doc.status,
    timestamp: doc.timestamp,
    visitorHash: doc.visitorHash || undefined,
    ip,
    ipv4,
    ipv6,
    country: doc.country || "Unknown",
    region: doc.region || undefined,
    city: doc.city || undefined,
    timezone: doc.timezone || undefined,
    language: doc.language || undefined,
    screen: doc.screen || undefined,
    network: doc.network || undefined,
    device: doc.device || "Desktop",
    browser: doc.browser || "Other",
    os: doc.os || "Other",
    userAgent: doc.userAgent || undefined,
    referrer: doc.referrer || (doc.type === "visit" ? "Direct" : undefined),
    referrerUrl: doc.referrerUrl || undefined,
    path: doc.path || (doc.type === "visit" ? "/" : undefined),
    url: doc.url || undefined,
    title: cleanMediaTitle(doc.title),
    uploader: doc.uploader || undefined,
    thumbnail: doc.thumbnail || undefined,
    platformId: doc.platformId || undefined,
    mode: doc.mode || undefined,
    formatSelector: doc.formatSelector || undefined,
    audioQualityArg: doc.audioQualityArg || undefined,
    qualityLabel: doc.qualityLabel || undefined,
    ext: doc.ext || undefined,
    filesize:
      typeof doc.filesize === "number" && doc.filesize > 0
        ? doc.filesize
        : undefined,
    durationMs:
      typeof doc.durationMs === "number" && doc.durationMs >= 0
        ? doc.durationMs
        : undefined,
    errorMessage: doc.errorMessage || undefined,
    errorDetails: doc.errorDetails || undefined,
  });
}

function toCleanDownloadItem(doc: DownloadHistoryDoc): CleanDownloadItem {
  const { ip, ipv4, ipv6 } = inferIpFamilies(doc);
  return stripEmpty<CleanDownloadItem>({
    id: doc.id,
    timestamp: doc.timestamp,
    url: doc.url,
    title: cleanMediaTitle(doc.title) || "Media Download",
    uploader: doc.uploader || undefined,
    thumbnail: doc.thumbnail || undefined,
    mediaDuration:
      typeof doc.mediaDuration === "number" && doc.mediaDuration > 0
        ? doc.mediaDuration
        : undefined,
    platformId: doc.platformId || "universal",
    mode: doc.mode || "video",
    formatSelector: doc.formatSelector || undefined,
    ext: doc.ext || "mp4",
    audioQualityArg: doc.audioQualityArg || undefined,
    qualityLabel: doc.qualityLabel || "HD",
    filename: doc.filename,
    filesize: doc.filesize || 0,
    durationMs:
      typeof doc.durationMs === "number" && doc.durationMs >= 0
        ? doc.durationMs
        : undefined,
    ip,
    ipv4,
    ipv6,
    country: doc.country || "Unknown",
    region: doc.region || undefined,
    city: doc.city || undefined,
    timezone: doc.timezone || undefined,
    device: doc.device || "Desktop",
    browser: doc.browser || "Other",
    os: doc.os || "Other",
  });
}

// Group single-file user journeys (Visit -> Extract -> Download) while splitting multiple extracted/downloaded files into separate rows
function buildUserActivitySessions(
  eventsDesc: CleanActivityItem[]
): UserActivitySession[] {
  const sessions: UserActivitySession[] = [];
  const openByVisitor = new Map<string, UserActivitySession>();
  const visitorCtx = new Map<
    string,
    {
      ipv4?: string;
      ipv6?: string;
      timezone?: string;
      language?: string;
      screen?: string;
      network?: string;
      referrer?: string;
      referrerUrl?: string;
      lastSeenAt: number;
    }
  >();

  // Walk chronologically (oldest -> newest) so each file download completes and seals its own row
  const eventsAsc = [...eventsDesc].reverse();

  for (const ev of eventsAsc) {
    const key = ev.visitorHash || `${ev.ip}:${ev.device}:${ev.browser}`;

    let ctx = visitorCtx.get(key);
    if (!ctx || ev.timestamp - ctx.lastSeenAt > SESSION_GROUP_GAP_MS) {
      ctx = { lastSeenAt: ev.timestamp };
      visitorCtx.set(key, ctx);
    } else {
      ctx.lastSeenAt = ev.timestamp;
    }
    if (ev.ipv4) ctx.ipv4 = ev.ipv4;
    if (ev.ipv6) ctx.ipv6 = ev.ipv6;
    if (ev.timezone) ctx.timezone = ev.timezone;
    if (ev.language) ctx.language = ev.language;
    if (ev.screen) ctx.screen = ev.screen;
    if (ev.network) ctx.network = ev.network;
    if (ev.referrer) ctx.referrer = ev.referrer;
    if (ev.referrerUrl) ctx.referrerUrl = ev.referrerUrl;

    let open = openByVisitor.get(key);
    if (open && ev.timestamp - open.latestAt > SESSION_GROUP_GAP_MS) {
      openByVisitor.delete(key);
      open = undefined;
    }

    let canAttach = false;
    if (open && !open.hasError) {
      if (ev.type === "visit") {
        // Only merge consecutive idle page visits before any media extraction or download
        canAttach = open.counts.extracts === 0 && open.counts.downloads === 0;
      } else if (ev.type === "extract") {
        // Attach the first extraction to its preceding visit; any subsequent extraction starts a new file row
        canAttach = open.counts.extracts === 0 && open.counts.downloads === 0;
      } else if (ev.type === "download") {
        // At most 1 file download per row; a 2nd download (same or different URL) always gets its own row
        const sameUrl =
          !open.primaryMedia?.url ||
          !ev.url ||
          open.primaryMedia.url === ev.url;
        canAttach = open.counts.downloads === 0 && sameUrl;
      }
    }

    if (open && canAttach) {
      open.sessionId = ev.id;
      open.latestAt = Math.max(open.latestAt, ev.timestamp);
      open.steps.unshift(ev); // Keep newest step first inside expanded view
      open.counts.total += 1;
      if (ev.type === "visit") open.counts.visits += 1;
      if (ev.type === "extract") open.counts.extracts += 1;
      if (ev.type === "download") open.counts.downloads += 1;

      if (ev.status === "error") {
        open.counts.errors += 1;
        open.hasError = true;
        open.overallStatus = "error";
        open.latestError =
          ev.errorDetails?.rawError || ev.errorMessage || "Action failed";
        open.latestErrorEventId = ev.id;
      }

      if (ev.ipv4 || ctx.ipv4) open.ipv4 = ev.ipv4 || open.ipv4 || ctx.ipv4;
      if (ev.ipv6 || ctx.ipv6) open.ipv6 = ev.ipv6 || open.ipv6 || ctx.ipv6;
      if (ev.timezone || ctx.timezone)
        open.timezone = ev.timezone || open.timezone || ctx.timezone;
      if (ev.language || ctx.language)
        open.language = ev.language || open.language || ctx.language;
      if (ev.screen || ctx.screen)
        open.screen = ev.screen || open.screen || ctx.screen;
      if (ev.network || ctx.network)
        open.network = ev.network || open.network || ctx.network;

      if (ev.type === "visit") {
        open.entryPath = ev.path || open.entryPath;
        open.referrer = ev.referrer || open.referrer;
        open.referrerUrl = ev.referrerUrl || open.referrerUrl;
      }

      if (ev.url) {
        if (!open.primaryMedia) {
          open.primaryMedia = stripEmpty({
            url: ev.url,
            title: ev.title,
            uploader: ev.uploader,
            thumbnail: ev.thumbnail,
            platformId: ev.platformId,
            mode: ev.mode,
            formatSelector: ev.formatSelector,
            audioQualityArg: ev.audioQualityArg,
            qualityLabel: ev.qualityLabel,
            ext: ev.ext,
            filesize: ev.filesize,
            durationMs: ev.durationMs,
          });
        } else {
          // Newer event (e.g. actual file download) overrides format/quality/size/latency while preserving title/thumbnail
          open.primaryMedia = stripEmpty({
            url: ev.url || open.primaryMedia.url,
            title: ev.title || open.primaryMedia.title,
            uploader: ev.uploader || open.primaryMedia.uploader,
            thumbnail: ev.thumbnail || open.primaryMedia.thumbnail,
            platformId: ev.platformId || open.primaryMedia.platformId,
            mode: ev.mode || open.primaryMedia.mode,
            formatSelector:
              ev.formatSelector || open.primaryMedia.formatSelector,
            audioQualityArg:
              ev.audioQualityArg || open.primaryMedia.audioQualityArg,
            qualityLabel: ev.qualityLabel || open.primaryMedia.qualityLabel,
            ext: ev.ext || open.primaryMedia.ext,
            filesize: ev.filesize ?? open.primaryMedia.filesize,
            durationMs: ev.durationMs ?? open.primaryMedia.durationMs,
          });
        }
      }

      // Seal row once a download occurs or an error happens so next file action creates a new row
      if (open.counts.downloads >= 1 || open.hasError) {
        openByVisitor.delete(key);
      }
    } else {
      const isErr = ev.status === "error";
      const newSession: UserActivitySession = stripEmpty<UserActivitySession>({
        sessionId: ev.id,
        startedAt: ev.timestamp,
        latestAt: ev.timestamp,
        visitorHash: key,
        ip: ev.ip,
        ipv4: ev.ipv4 || ctx.ipv4,
        ipv6: ev.ipv6 || ctx.ipv6,
        country: ev.country,
        region: ev.region,
        city: ev.city,
        timezone: ev.timezone || ctx.timezone,
        language: ev.language || ctx.language,
        screen: ev.screen || ctx.screen,
        network: ev.network || ctx.network,
        device: ev.device,
        browser: ev.browser,
        os: ev.os,
        referrer: ev.referrer || ctx.referrer,
        referrerUrl: ev.referrerUrl || ctx.referrerUrl,
        entryPath: ev.type === "visit" ? ev.path || "/" : undefined,
        overallStatus: isErr ? "error" : "success",
        hasError: isErr,
        counts: {
          total: 1,
          visits: ev.type === "visit" ? 1 : 0,
          extracts: ev.type === "extract" ? 1 : 0,
          downloads: ev.type === "download" ? 1 : 0,
          errors: isErr ? 1 : 0,
        },
        primaryMedia: ev.url
          ? stripEmpty({
              url: ev.url,
              title: ev.title,
              uploader: ev.uploader,
              thumbnail: ev.thumbnail,
              platformId: ev.platformId,
              mode: ev.mode,
              formatSelector: ev.formatSelector,
              audioQualityArg: ev.audioQualityArg,
              qualityLabel: ev.qualityLabel,
              ext: ev.ext,
              filesize: ev.filesize,
              durationMs: ev.durationMs,
            })
          : undefined,
        latestError: isErr
          ? ev.errorDetails?.rawError || ev.errorMessage || "Action failed"
          : undefined,
        latestErrorEventId: isErr ? ev.id : undefined,
        steps: [ev],
      });

      sessions.push(newSession);

      if (ev.type === "download" || isErr) {
        openByVisitor.delete(key);
      } else {
        openByVisitor.set(key, newSession);
      }
    }
  }

  sessions.sort((a, b) => b.latestAt - a.latestAt);
  return sessions;
}

// --- 1. Lightweight Sidebar Summary ---

export async function getAdminSummary(): Promise<AdminSummaryPayload> {
  const now = Date.now();
  const activeCutoff = now - 15 * 60 * 1000;
  const window30d = now - 30 * 24 * 60 * 60 * 1000;
  const databaseName = process.env.MONGODB_DB?.trim() || "toolix";
  const db = await getMongoDb();

  if (!db) {
    return {
      updatedAt: now,
      retentionDays: RETENTION_DAYS,
      lastRetentionSweepAt: globalThis.__toolixLastRetentionSweepAt || null,
      db: stripEmpty({
        connected: false,
        name: databaseName,
        error: lastMongoError || undefined,
      }),
      counts: { activeNow: 0, downloads: 0, errors: 0 },
    };
  }

  const [activeVisitors, downloads, errors] = await Promise.all([
    db
      .collection<TelemetryEventDoc>("telemetry_events")
      .distinct("visitorHash", {
        timestamp: { $gte: activeCutoff },
        device: { $ne: "Bot" },
      }),
    db.collection("download_history").countDocuments(),
    db.collection("telemetry_events").countDocuments({
      status: "error",
      timestamp: { $gte: window30d },
    }),
  ]);

  return {
    updatedAt: now,
    retentionDays: RETENTION_DAYS,
    lastRetentionSweepAt: globalThis.__toolixLastRetentionSweepAt || null,
    db: { connected: true, name: databaseName },
    counts: {
      activeNow: activeVisitors.filter(Boolean).length,
      downloads,
      errors,
    },
  };
}

// --- 2. Overview Analytics Page Data ---

export async function getAdminOverview(
  daysInput = 30
): Promise<AdminOverviewPayload> {
  const windowDays = Math.min(90, Math.max(1, Number(daysInput) || 30));
  const now = Date.now();
  const windowStart = now - windowDays * 24 * 60 * 60 * 1000;
  const activeCutoff = now - 15 * 60 * 1000;

  const db = await getMongoDb();
  let windowEvents: TelemetryEventDoc[] = [];
  const rollupMap = new Map<string, DailyRollupRecord>();

  if (db) {
    const [rawDocs, rawRollups] = await Promise.all([
      db
        .collection<TelemetryEventDoc>("telemetry_events")
        .find(
          { timestamp: { $gte: windowStart } },
          {
            projection: {
              _id: 0,
              createdAt: 0,
              errorMessage: 0,
              errorDetails: 0,
              uploader: 0,
              userAgent: 0,
            },
          }
        )
        .sort({ timestamp: -1 })
        .limit(5000)
        .toArray(),
      db
        .collection<DailyRollupRecord>("daily_rollups")
        .find({ dateKey: { $gte: toDateKey(windowStart) } })
        .toArray(),
    ]);

    windowEvents = rawDocs;
    for (const r of rawRollups) {
      rollupMap.set(r.dateKey, r);
    }
  }

  const allWindowDates: string[] = [];
  for (let i = windowDays - 1; i >= 0; i--) {
    allWindowDates.push(toDateKey(now - i * 24 * 60 * 60 * 1000));
  }
  const firstActiveIdx = allWindowDates.findIndex((d) => {
    const r = rollupMap.get(d);
    return Boolean(
      r && (r.visits || r.extractions || r.downloads || r.errors)
    );
  });
  const minChartPoints = Math.min(7, windowDays);
  const maxAllowedStartIdx = Math.max(0, allWindowDates.length - minChartPoints);
  const startIdx =
    firstActiveIdx === -1
      ? maxAllowedStartIdx
      : Math.min(maxAllowedStartIdx, Math.max(0, firstActiveIdx - 1));

  const timeline = allWindowDates.slice(startIdx).map((dKey) => {
    const r = rollupMap.get(dKey);
    return {
      date: dKey,
      visits: r?.visits || 0,
      extractions: r?.extractions || 0,
      downloads: r?.downloads || 0,
      errors: r?.errors || 0,
      bytes: r?.bandwidthBytes || 0,
    };
  });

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
    { extractions: number; downloads: number; errors: number }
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
      thumbnail?: string;
      extractions: number;
      downloads: number;
      bytes: number;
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
      const ref = ev.referrer || "Direct";
      referrerCounts.set(ref, (referrerCounts.get(ref) || 0) + 1);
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

    if (ev.platformId) {
      const p = platformStats.get(ev.platformId) || {
        extractions: 0,
        downloads: 0,
        errors: 0,
      };
      if (ev.type === "extract") p.extractions += 1;
      if (ev.type === "download" && ev.status === "success") p.downloads += 1;
      if (ev.status === "error") p.errors += 1;
      platformStats.set(ev.platformId, p);
    }

    if (
      ev.url &&
      (ev.type === "extract" || ev.type === "download") &&
      ev.status === "success"
    ) {
      const cleanedTitle = cleanMediaTitle(ev.title) || ev.url;
      const existing = mediaStats.get(ev.url) || {
        url: ev.url,
        title: cleanedTitle,
        platformId: ev.platformId || "universal",
        thumbnail: ev.thumbnail || undefined,
        extractions: 0,
        downloads: 0,
        bytes: 0,
        lastSeen: ev.timestamp,
      };
      if (cleanedTitle && existing.title === existing.url) {
        existing.title = cleanedTitle;
      }
      if (ev.thumbnail && !existing.thumbnail) {
        existing.thumbnail = ev.thumbnail;
      }
      if (ev.type === "extract") existing.extractions += 1;
      if (ev.type === "download") {
        existing.downloads += 1;
        existing.bytes += ev.filesize || 0;
      }
      if (ev.timestamp > existing.lastSeen) existing.lastSeen = ev.timestamp;
      mediaStats.set(ev.url, existing);
    }
  }

  let rollupVisits = 0;
  let rollupExtractions = 0;
  let rollupDownloads = 0;
  let rollupErrors = 0;
  let rollupBytes = 0;
  for (const r of rollupMap.values()) {
    rollupVisits += r.visits || 0;
    rollupExtractions += r.extractions || 0;
    rollupDownloads += r.downloads || 0;
    rollupErrors += r.errors || 0;
    rollupBytes += r.bandwidthBytes || 0;
  }

  const visits = Math.max(rollupVisits, eventVisits);
  const extractions = Math.max(rollupExtractions, eventExtractions);
  const downloads = Math.max(rollupDownloads, eventDownloads);
  const errors = Math.max(rollupErrors, eventErrors);
  const bandwidthBytes = Math.max(rollupBytes, eventBandwidth);

  const extractSuccessRate =
    eventExtractions > 0
      ? Math.round((successfulExtractions / eventExtractions) * 1000) / 10
      : 100;

  const toNamedList = (map: Map<string, number>, limit = 6) =>
    Array.from(map.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, limit);

  return {
    windowDays,
    updatedAt: now,
    kpis: {
      visits,
      uniqueVisitors: uniqueVisitorSet.size,
      activeNow: active15mSet.size,
      extractions,
      extractSuccessRate,
      downloads,
      videoDownloads,
      audioDownloads,
      errors,
      bandwidthBytes,
      avgLatencyMs:
        extractLatencyCount > 0
          ? Math.round(extractLatencySum / extractLatencyCount)
          : 0,
    },
    timeline,
    platforms: Array.from(platformStats.entries())
      .map(([id, v]) => ({ id, ...v }))
      .sort((a, b) => b.downloads + b.extractions - (a.downloads + a.extractions)),
    audience: {
      countries: Array.from(countryCounts.entries())
        .map(([code, count]) => ({ code, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 8),
      devices: toNamedList(deviceCounts, 4),
      browsers: toNamedList(browserCounts, 5),
      os: toNamedList(osCounts, 5),
      referrers: toNamedList(referrerCounts, 6),
    },
    topMedia: Array.from(mediaStats.values())
      .map((item) => stripEmpty(item))
      .sort((a, b) => b.downloads - a.downloads || b.extractions - a.extractions)
      .slice(0, 6),
  };
}

// --- 3. Activity Monitor & Download Vault Page Data (20 per page + Grouped User Sessions) ---

export interface ActivityQueryOptions {
  days?: number;
  section?: "stream" | "downloads";
  groupMode?: "sessions" | "raw";
  type?: string;
  status?: string;
  platform?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}

export async function getAdminActivity(
  opts: ActivityQueryOptions = {}
): Promise<AdminActivityPayload> {
  const days = Math.min(90, Math.max(1, Number(opts.days) || 30));
  const pageSize = Math.min(50, Math.max(5, Number(opts.pageSize) || 20));
  const requestedPage = Math.max(1, Number(opts.page) || 1);
  const section = opts.section === "downloads" ? "downloads" : "stream";
  const groupMode = opts.groupMode === "raw" ? "raw" : "sessions";

  const now = Date.now();
  const windowStart = now - days * 24 * 60 * 60 * 1000;
  const db = await getMongoDb();

  if (!db) {
    return {
      updatedAt: now,
      page: 1,
      pageSize,
      totalPages: 1,
      totalItems: 0,
      totalEvents: 0,
      totalSessions: 0,
      totalDownloads: 0,
      totalErrorEvents: 0,
      sessions: [],
      events: [],
      downloads: [],
    };
  }

  const eventFilter: Record<string, unknown> = {
    timestamp: { $gte: windowStart },
  };
  if (opts.type && opts.type !== "all") {
    eventFilter.type = opts.type;
  }
  if (opts.status && opts.status !== "all") {
    eventFilter.status = opts.status;
  }
  if (opts.platform && opts.platform !== "all") {
    eventFilter.platformId = opts.platform;
  }

  const dlFilter: Record<string, unknown> = {
    timestamp: { $gte: windowStart },
  };
  if (opts.platform && opts.platform !== "all") {
    dlFilter.platformId = opts.platform;
  }

  const [rawEvents, rawDownloads] = await Promise.all([
    db
      .collection<TelemetryEventDoc>("telemetry_events")
      .find(eventFilter, { projection: { _id: 0, createdAt: 0 } })
      .sort({ timestamp: -1 })
      .limit(2000)
      .toArray(),
    db
      .collection<DownloadHistoryDoc>("download_history")
      .find(dlFilter, { projection: { _id: 0, createdAt: 0 } })
      .sort({ timestamp: -1 })
      .limit(1000)
      .toArray(),
  ]);

  const q = opts.search?.trim().toLowerCase() || "";

  let allEvents = rawEvents.map(toCleanActivityItem);
  let allDownloads = rawDownloads.map(toCleanDownloadItem);

  if (q) {
    allEvents = allEvents.filter((ev) =>
      [
        ev.ip,
        ev.ipv4,
        ev.ipv6,
        ev.country,
        ev.region,
        ev.city,
        ev.timezone,
        ev.device,
        ev.browser,
        ev.os,
        ev.path,
        ev.referrer,
        ev.referrerUrl,
        ev.url,
        ev.title,
        ev.uploader,
        ev.platformId,
        ev.qualityLabel,
        ev.errorMessage,
        ev.errorDetails?.rawError,
        ev.errorDetails?.errorCode,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q)
    );

    allDownloads = allDownloads.filter((dl) =>
      [
        dl.ip,
        dl.ipv4,
        dl.ipv6,
        dl.country,
        dl.city,
        dl.url,
        dl.title,
        dl.uploader,
        dl.platformId,
        dl.qualityLabel,
        dl.filename,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }

  const totalErrorEvents = allEvents.filter((e) => e.status === "error").length;
  const allSessions = buildUserActivitySessions(allEvents);

  const totalEvents = allEvents.length;
  const totalSessions = allSessions.length;
  const totalDownloads = allDownloads.length;

  const activeTotal =
    section === "downloads"
      ? totalDownloads
      : groupMode === "sessions"
      ? totalSessions
      : totalEvents;

  const totalPages = Math.max(1, Math.ceil(activeTotal / pageSize));
  const safePage = Math.min(requestedPage, totalPages);
  const start = (safePage - 1) * pageSize;
  const end = start + pageSize;

  return {
    updatedAt: now,
    page: safePage,
    pageSize,
    totalPages,
    totalItems: activeTotal,
    totalEvents,
    totalSessions,
    totalDownloads,
    totalErrorEvents,
    sessions:
      section === "stream" && groupMode === "sessions"
        ? allSessions.slice(start, end)
        : [],
    events:
      section === "stream" && groupMode === "raw"
        ? allEvents.slice(start, end)
        : [],
    downloads:
      section === "downloads" ? allDownloads.slice(start, end) : [],
  };
}

// --- 4. Error Monitor Page Data (20 per page + Rich Diagnostics) ---

export async function getAdminErrors(opts: {
  days?: number;
  platform?: string;
  stage?: string;
  search?: string;
  page?: number;
  pageSize?: number;
} = {}): Promise<AdminErrorsPayload> {
  const days = Math.min(90, Math.max(1, Number(opts.days) || 30));
  const pageSize = Math.min(50, Math.max(5, Number(opts.pageSize) || 20));
  const requestedPage = Math.max(1, Number(opts.page) || 1);
  const now = Date.now();
  const windowStart = now - days * 24 * 60 * 60 * 1000;
  const db = await getMongoDb();

  if (!db) {
    return {
      updatedAt: now,
      page: 1,
      pageSize,
      totalPages: 1,
      total: 0,
      extractErrors: 0,
      downloadErrors: 0,
      byPlatform: [],
      errors: [],
    };
  }

  const query: Record<string, unknown> = {
    status: "error",
    timestamp: { $gte: windowStart },
  };
  if (opts.platform && opts.platform !== "all") {
    query.platformId = opts.platform;
  }

  const rawErrors = await db
    .collection<TelemetryEventDoc>("telemetry_events")
    .find(query, { projection: { _id: 0, createdAt: 0 } })
    .sort({ timestamp: -1 })
    .limit(1000)
    .toArray();

  const q = opts.search?.trim().toLowerCase() || "";
  let allErrors = rawErrors.map(toCleanActivityItem);

  if (q) {
    allErrors = allErrors.filter((e) =>
      [
        e.ip,
        e.ipv4,
        e.ipv6,
        e.country,
        e.city,
        e.url,
        e.title,
        e.platformId,
        e.errorMessage,
        e.errorDetails?.rawError,
        e.errorDetails?.errorCode,
        e.errorDetails?.stderr,
        e.errorDetails?.authSource,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }

  let extractErrors = 0;
  let downloadErrors = 0;
  const platMap = new Map<string, number>();

  for (const err of allErrors) {
    if (err.type === "extract") extractErrors += 1;
    if (err.type === "download") downloadErrors += 1;
    const pid = err.platformId || "universal";
    platMap.set(pid, (platMap.get(pid) || 0) + 1);
  }

  const stageFiltered =
    opts.stage === "extract" || opts.stage === "download"
      ? allErrors.filter((e) => e.type === opts.stage)
      : allErrors;

  const totalFiltered = stageFiltered.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));
  const safePage = Math.min(requestedPage, totalPages);
  const start = (safePage - 1) * pageSize;

  return {
    updatedAt: now,
    page: safePage,
    pageSize,
    totalPages,
    total: allErrors.length,
    extractErrors,
    downloadErrors,
    byPlatform: Array.from(platMap.entries())
      .map(([id, count]) => ({ id, count }))
      .sort((a, b) => b.count - a.count),
    errors: stageFiltered.slice(start, start + pageSize),
  };
}

// --- Deletions & Cleanup ---

export async function deleteTelemetryEventById(id: string): Promise<void> {
  const db = await getMongoDb();
  if (!db || !id) return;
  await db.collection("telemetry_events").deleteOne({ id });
}

export async function deleteTelemetryEventsByIds(ids: string[]): Promise<void> {
  const db = await getMongoDb();
  if (!db || !ids.length) return;
  await db.collection("telemetry_events").deleteMany({ id: { $in: ids } });
}

export async function deleteDownloadHistoryItem(id: string): Promise<void> {
  const db = await getMongoDb();
  if (!db || !id) return;
  await db.collection("download_history").deleteOne({ id });
}

export async function clearAllTelemetryData(
  scope: "all" | "events" | "downloads" | "errors" = "all"
): Promise<void> {
  const db = await getMongoDb();
  if (!db) return;

  if (scope === "errors") {
    await db.collection("telemetry_events").deleteMany({ status: "error" });
    return;
  }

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
