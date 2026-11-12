import { spawn } from "child_process";
import fs from "fs";
import path from "path";
import os from "os";
import crypto from "crypto";
import ffmpegStatic from "ffmpeg-static";
import {
  detectPlatform,
  sanitizeFilename,
  formatDuration,
} from "./platforms";
import {
  AudioFormatOption,
  EngineStatus,
  ExtractedMediaInfo,
  VideoFormatOption,
} from "./types";
import {
  type ErrorDebugDetails,
  getDynamicAdminSettings,
  invalidateDynamicSettingsCache,
  saveDynamicAdminSettings,
} from "./analytics";

const IS_VERCEL = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const BIN_DIR = IS_VERCEL
  ? path.join(os.tmpdir(), "toolix-bin")
  : path.join(process.cwd(), ".bin");
const IS_WIN = process.platform === "win32";
const YTDLP_FILENAME = IS_WIN ? "yt-dlp.exe" : "yt-dlp";
const LOCAL_YTDLP_PATH = path.join(BIN_DIR, YTDLP_FILENAME);
const MAX_COOKIES_BYTES = 512 * 1024; // 512 KB
const SAFE_BROWSER_SPEC_RE =
  /^(firefox|chrome|chromium|edge|brave|opera|vivaldi|safari|whale)(?:\+[a-zA-Z0-9_-]+)?(?::[a-zA-Z0-9_.\-/\\ ]+)?$/i;
const SAFE_PROXY_URL_RE = /^(https?|socks5h?):\/\/[^\s]+$/i;

let cachedYtDlpPath: string | null = null;
let cachedYtDlpVersion: string | null = null;
let initPromise: Promise<string> | null = null;

function getDefaultCookieFileCandidates(): string[] {
  const candidates: string[] = [];
  if (process.env.YTDLP_COOKIES_PATH?.trim()) {
    candidates.push(path.resolve(process.env.YTDLP_COOKIES_PATH.trim()));
  }
  candidates.push(
    path.join(BIN_DIR, "cookies.txt"),
    path.join(process.cwd(), ".bin", "cookies.txt"),
    path.join(process.cwd(), "cookies.txt")
  );
  return Array.from(new Set(candidates));
}

export async function detectConfiguredAuth(): Promise<{
  configured: boolean;
  source: "admin-db" | "file" | "env" | "browser" | null;
}> {
  try {
    const dyn = await getDynamicAdminSettings();
    if (dyn.cookiesText?.trim()) {
      return { configured: true, source: "admin-db" };
    }
  } catch {
    // ignore dynamic settings error
  }

  for (const filePath of getDefaultCookieFileCandidates()) {
    try {
      if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        return { configured: true, source: "file" };
      }
    } catch {
      // ignore unreadable path
    }
  }

  if (
    process.env.YTDLP_COOKIES?.trim() ||
    process.env.YTDLP_COOKIES_BASE64?.trim()
  ) {
    return { configured: true, source: "env" };
  }

  const browserSpec = process.env.YTDLP_COOKIES_FROM_BROWSER?.trim();
  if (browserSpec && SAFE_BROWSER_SPEC_RE.test(browserSpec)) {
    return { configured: true, source: "browser" };
  }

  return { configured: false, source: null };
}

export function validateProxyUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (!SAFE_PROXY_URL_RE.test(trimmed)) {
    throw new Error(
      "Invalid proxy URL. Expected http://, https://, socks5://, or socks5h:// URL."
    );
  }
  return trimmed;
}

export function normalizeCookiesContent(raw: string): string {
  if (raw.includes("\0")) {
    throw new Error("Invalid cookies content.");
  }
  if (Buffer.byteLength(raw, "utf8") > MAX_COOKIES_BYTES) {
    throw new Error("Cookies file exceeds the maximum allowed size (512 KB).");
  }

  let text = raw.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  if (!text.includes("\n") && text.includes("\\n")) {
    text = text.replace(/\\n/g, "\n").replace(/\\t/g, "\t");
  }

  const trimmed = text.trim();
  if (!trimmed) {
    return "";
  }

  // Support JSON cookie array exports from browser extensions as well as Netscape cookies.txt
  if (trimmed.startsWith("[")) {
    try {
      const parsedJson = JSON.parse(trimmed);
      if (Array.isArray(parsedJson)) {
        const netscapeLines: string[] = ["# Netscape HTTP Cookie File"];
        for (const item of parsedJson) {
          if (
            item &&
            typeof item === "object" &&
            typeof item.domain === "string" &&
            typeof item.name === "string"
          ) {
            let domain = item.domain.trim().replace(/[\t\r\n]/g, "");
            if (!domain) continue;
            if (item.hostOnly === false && !domain.startsWith(".")) {
              domain = `.${domain}`;
            }
            const includeSubdomains = domain.startsWith(".") ? "TRUE" : "FALSE";
            const cookiePath =
              typeof item.path === "string" && item.path.trim()
                ? item.path.trim().replace(/[\t\r\n]/g, "")
                : "/";
            const secure = item.secure ? "TRUE" : "FALSE";
            const expiry =
              typeof item.expirationDate === "number" &&
              Number.isFinite(item.expirationDate)
                ? String(Math.max(0, Math.floor(item.expirationDate)))
                : "0";
            const name = item.name.replace(/[\t\r\n]/g, "");
            const value = String(item.value ?? "").replace(/[\t\r\n]/g, "");
            netscapeLines.push(
              `${domain}\t${includeSubdomains}\t${cookiePath}\t${secure}\t${expiry}\t${name}\t${value}`
            );
          }
        }
        if (netscapeLines.length > 1) {
          return `${netscapeLines.join("\n")}\n`;
        }
      }
    } catch {
      // fall through to Netscape format check
    }
  }

  const hasNetscapeHeader = /^#\s*(Netscape\s+)?HTTP\s+Cookie\s+File/im.test(
    trimmed
  );
  const normalizedLines: string[] = [];
  let cookieRowCount = 0;

  for (const rawLine of trimmed.split("\n")) {
    const l = rawLine.trim();
    if (!l || (l.startsWith("#") && !l.startsWith("#HttpOnly_"))) {
      normalizedLines.push(rawLine);
      continue;
    }
    if (l.split("\t").length >= 7) {
      normalizedLines.push(l);
      cookieRowCount += 1;
      continue;
    }
    // Recover copy-pasted Netscape rows where tabs were converted to spaces
    const spaceParts = l.split(/\s+/);
    if (
      spaceParts.length >= 7 &&
      /^(TRUE|FALSE)$/i.test(spaceParts[1]) &&
      /^(TRUE|FALSE)$/i.test(spaceParts[3]) &&
      /^\d+$/.test(spaceParts[4])
    ) {
      const fixedRow = [
        spaceParts[0],
        spaceParts[1].toUpperCase(),
        spaceParts[2],
        spaceParts[3].toUpperCase(),
        spaceParts[4],
        spaceParts[5],
        spaceParts.slice(6).join(" "),
      ].join("\t");
      normalizedLines.push(fixedRow);
      cookieRowCount += 1;
      continue;
    }
    normalizedLines.push(rawLine);
  }

  if (!hasNetscapeHeader && cookieRowCount === 0) {
    throw new Error(
      "Invalid cookies format. Please provide a Netscape cookies.txt file or a JSON cookie export."
    );
  }

  const rebuilt = normalizedLines.join("\n").trim();
  const withHeader = hasNetscapeHeader
    ? rebuilt
    : `# Netscape HTTP Cookie File\n${rebuilt}`;

  return `${withHeader}\n`;
}

export interface CookieHealthSummary {
  hasCookies: boolean;
  cookieRows: number;
  youtubeCookiesCount: number;
  hasYouTubeLoginTokens: boolean;
  expiredCookiesCount: number;
}

export function inspectCookiesHealth(text: string): CookieHealthSummary {
  const trimmed = text.trim();
  if (!trimmed) {
    return {
      hasCookies: false,
      cookieRows: 0,
      youtubeCookiesCount: 0,
      hasYouTubeLoginTokens: false,
      expiredCookiesCount: 0,
    };
  }

  const nowSec = Math.floor(Date.now() / 1000);
  let cookieRows = 0;
  let youtubeCookiesCount = 0;
  let expiredCookiesCount = 0;
  const youtubeAuthNames = new Set<string>();

  for (const line of trimmed.split("\n")) {
    const l = line.trim();
    if (!l || (l.startsWith("#") && !l.startsWith("#HttpOnly_"))) continue;
    const cols = l.split("\t");
    if (cols.length < 7) continue;
    cookieRows += 1;

    const domain = cols[0].replace(/^#HttpOnly_/i, "").toLowerCase();
    const expiry = Number(cols[4]);
    const name = cols[5];

    if (Number.isFinite(expiry) && expiry > 0 && expiry < nowSec) {
      expiredCookiesCount += 1;
    }

    if (
      domain.includes("youtube.com") ||
      domain.includes("google.com")
    ) {
      youtubeCookiesCount += 1;
      if (
        name === "SID" ||
        name === "__Secure-1PSID" ||
        name === "__Secure-3PSID" ||
        name === "SAPISID" ||
        name === "__Secure-1PAPISID" ||
        name === "LOGIN_INFO"
      ) {
        youtubeAuthNames.add(name);
      }
    }
  }

  return {
    hasCookies: cookieRows > 0,
    cookieRows,
    youtubeCookiesCount,
    hasYouTubeLoginTokens:
      youtubeAuthNames.has("SAPISID") ||
      youtubeAuthNames.has("__Secure-1PAPISID") ||
      youtubeAuthNames.has("__Secure-1PSID") ||
      youtubeAuthNames.has("SID"),
    expiredCookiesCount,
  };
}

interface PreparedAuthArgs {
  args: string[];
  source: string;
  finish: (opts?: { succeeded?: boolean; stderr?: string }) => Promise<void>;
}

async function prepareYtDlpAuthArgs(): Promise<PreparedAuthArgs> {
  const extraArgs: string[] = ["--js-runtimes", "node"];
  const dynamicSettings = await getDynamicAdminSettings().catch(() => ({
    cookiesText: "",
    proxyUrl: "",
    updatedAt: null,
  }));

  const proxyUrl =
    dynamicSettings.proxyUrl?.trim() || process.env.YTDLP_PROXY?.trim() || "";
  if (proxyUrl) {
    if (!SAFE_PROXY_URL_RE.test(proxyUrl)) {
      throw new Error(
        "Invalid proxy URL. Expected http://, https://, socks5://, or socks5h:// URL."
      );
    }
    extraArgs.push("--proxy", proxyUrl);
  }

  let rawCookiesText = dynamicSettings.cookiesText?.trim() || "";
  let fromAdminDb = Boolean(rawCookiesText);
  let authSource = fromAdminDb ? "admin-db" : "none";

  if (!rawCookiesText) {
    for (const candidate of getDefaultCookieFileCandidates()) {
      try {
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          rawCookiesText = await fs.promises.readFile(candidate, "utf8");
          if (rawCookiesText.trim()) {
            fromAdminDb = false;
            authSource = "file";
            break;
          }
        }
      } catch {
        // ignore unreadable candidate
      }
    }
  }

  if (!rawCookiesText && process.env.YTDLP_COOKIES?.trim()) {
    rawCookiesText = process.env.YTDLP_COOKIES.trim();
    fromAdminDb = false;
    authSource = "env-text";
  }

  if (!rawCookiesText && process.env.YTDLP_COOKIES_BASE64?.trim()) {
    try {
      rawCookiesText = Buffer.from(
        process.env.YTDLP_COOKIES_BASE64.trim(),
        "base64"
      ).toString("utf8");
      fromAdminDb = false;
      authSource = "env-base64";
    } catch {
      throw new Error(
        "Failed to decode YTDLP_COOKIES_BASE64 environment variable."
      );
    }
  }

  if (rawCookiesText) {
    const normalized = normalizeCookiesContent(rawCookiesText);
    if (normalized) {
      const authTempDir = await fs.promises.mkdtemp(
        path.join(os.tmpdir(), "toolix-auth-")
      );
      const cookieFilePath = path.join(authTempDir, "cookies.txt");
      await fs.promises.writeFile(cookieFilePath, normalized, {
        encoding: "utf8",
        mode: 0o600,
      });

      return {
        args: [...extraArgs, "--cookies", cookieFilePath],
        source: authSource,
        finish: async (opts) => {
          try {
            // If yt-dlp refreshed session cookies (e.g. SIDCC) during a valid authenticated run, sync back to MongoDB
            if (
              fromAdminDb &&
              opts?.succeeded &&
              !/cookies are no longer valid/i.test(opts.stderr || "") &&
              fs.existsSync(cookieFilePath)
            ) {
              const updatedText = await fs.promises.readFile(
                cookieFilePath,
                "utf8"
              );
              const health = inspectCookiesHealth(updatedText);
              if (
                health.hasYouTubeLoginTokens &&
                updatedText.trim() &&
                updatedText.trim() !== normalized.trim()
              ) {
                await saveDynamicAdminSettings({
                  cookiesText: updatedText,
                }).catch(() => {});
                invalidateDynamicSettingsCache();
              }
            }
          } catch {
            // ignore sync errors
          } finally {
            try {
              await fs.promises.rm(authTempDir, { recursive: true, force: true });
            } catch {
              // ignore cleanup errors
            }
          }
        },
      };
    }
  }

  const browserSpec = process.env.YTDLP_COOKIES_FROM_BROWSER?.trim();
  if (browserSpec) {
    if (!SAFE_BROWSER_SPEC_RE.test(browserSpec)) {
      throw new Error(
        "Invalid YTDLP_COOKIES_FROM_BROWSER value. Expected a browser name such as 'firefox', 'edge', or 'chrome'."
      );
    }
    return {
      args: [...extraArgs, "--cookies-from-browser", browserSpec],
      source: `browser:${browserSpec}`,
      finish: async () => {},
    };
  }

  return {
    args: extraArgs,
    source: "none",
    finish: async () => {},
  };
}

export class YtDlpExecutionError extends Error {
  public readonly details: ErrorDebugDetails;

  constructor(userFacingMessage: string, details: ErrorDebugDetails) {
    super(userFacingMessage);
    this.name = "YtDlpExecutionError";
    this.details = details;
  }
}

export function classifyYtDlpErrorCode(rawError: string, stderr = ""): string {
  const combined = `${rawError}\n${stderr}`;
  if (/cookies are no longer valid/i.test(combined)) return "COOKIES_ROTATED";
  if (/HTTP Error 403|403:?\s*Forbidden/i.test(combined)) return "HTTP_403_FORBIDDEN";
  if (/not a bot|sign in to confirm/i.test(combined)) return "BOT_CHECK_AUTH";
  if (/private video|login required|members-only|age-restricted|sign in/i.test(combined))
    return "AUTH_OR_PRIVATE_MEDIA";
  if (/HTTP Error 429|Too Many Requests/i.test(combined)) return "RATE_LIMITED_429";
  if (/Requested format is not available|no video formats/i.test(combined))
    return "FORMAT_UNAVAILABLE";
  if (/ffmpeg|Postprocessing|Conversion failed/i.test(combined))
    return "FFMPEG_MUX_ERROR";
  if (/timed out|timeout/i.test(combined)) return "EXECUTION_TIMEOUT";
  if (/Unsupported URL|is not a valid URL/i.test(combined))
    return "UNSUPPORTED_URL";
  if (/Video unavailable|removed|deleted|does not exist/i.test(combined))
    return "MEDIA_UNAVAILABLE";
  return "EXTRACTOR_ERROR";
}

function sanitizeArgsForLog(args: string[]): string {
  const out: string[] = [];
  for (let i = 0; i < args.length; i++) {
    const token = args[i];
    if (token === "--cookies") {
      out.push("--cookies", "[cookies.txt]");
      i += 1;
    } else if (token === "--proxy") {
      out.push("--proxy", "[redacted-proxy]");
      i += 1;
    } else if (token === "--ffmpeg-location") {
      out.push("--ffmpeg-location", "[ffmpeg]");
      i += 1;
    } else if (token === "-o") {
      out.push("-o", "[temp-media]");
      i += 1;
    } else {
      out.push(token);
    }
  }
  return out.join(" ");
}

export function extractErrorDebugDetails(
  err: unknown,
  fallbackSelector?: string
): ErrorDebugDetails {
  if (err instanceof YtDlpExecutionError) {
    return err.details;
  }
  const rawError =
    err instanceof Error ? err.message : "Unknown media execution error";
  return {
    errorCode: classifyYtDlpErrorCode(rawError),
    rawError,
    formatSelector: fallbackSelector,
    ytDlpVersion: cachedYtDlpVersion || undefined,
    ffmpegReady: Boolean(getFfmpegPath()),
    runtimeEnv: IS_VERCEL ? "vercel" : "local",
  };
}

function formatUserFacingYtDlpError(rawErr: string): string {
  if (/not a bot|--cookies|sign in to confirm/i.test(rawErr)) {
    console.warn(
      "[Toolix Auth] Platform requested sign-in verification. Admin fix: run `npm run setup:cookies <cookies.txt>` locally, or set YTDLP_COOKIES_BASE64 / YTDLP_COOKIES_FROM_BROWSER / YTDLP_PROXY on the server."
    );
    return "This media source currently requires authenticated server access. Please try again shortly or try another link.";
  }
  return rawErr;
}

function getDownloadUrlForPlatform(): string {
  if (process.platform === "win32") {
    return "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe";
  }
  if (process.platform === "darwin") {
    return "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_macos";
  }
  if (process.arch === "arm64") {
    return "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_linux_aarch64";
  }
  return "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_linux";
}

let ffmpegInstallPromise: Promise<string | null> | null = null;

export function getFfmpegPath(): string | null {
  try {
    if (ffmpegStatic && typeof ffmpegStatic === "string" && fs.existsSync(ffmpegStatic)) {
      return ffmpegStatic;
    }
  } catch {
    // ignore
  }

  // Fallback check inside node_modules/ffmpeg-static
  const fallbackStaticPath = path.join(
    process.cwd(),
    "node_modules",
    "ffmpeg-static",
    IS_WIN ? "ffmpeg.exe" : "ffmpeg"
  );
  if (fs.existsSync(fallbackStaticPath)) {
    return fallbackStaticPath;
  }

  return null;
}

export async function ensureFfmpegBinary(): Promise<string | null> {
  const existing = getFfmpegPath();
  if (existing) return existing;

  if (ffmpegInstallPromise) return ffmpegInstallPromise;

  ffmpegInstallPromise = new Promise<string | null>((resolve) => {
    const installScript = path.join(
      process.cwd(),
      "node_modules",
      "ffmpeg-static",
      "install.js"
    );
    if (!fs.existsSync(installScript)) {
      resolve(null);
      return;
    }

    try {
      const proc = spawn(process.execPath, [installScript], {
        cwd: path.dirname(installScript),
        windowsHide: true,
        stdio: "ignore",
      });
      proc.on("error", () => resolve(getFfmpegPath()));
      proc.on("close", () => resolve(getFfmpegPath()));
    } catch {
      resolve(getFfmpegPath());
    }
  }).finally(() => {
    ffmpegInstallPromise = null;
  });

  return ffmpegInstallPromise;
}

async function execVersionCheck(binaryPath: string): Promise<string | null> {
  return new Promise((resolve) => {
    try {
      const proc = spawn(binaryPath, ["--version"], {
        windowsHide: true,
        stdio: ["ignore", "pipe", "ignore"],
      });
      let out = "";
      proc.stdout.on("data", (chunk) => {
        out += chunk.toString();
      });
      proc.on("error", () => resolve(null));
      proc.on("close", (code) => {
        if (code === 0 && out.trim()) {
          resolve(out.trim());
        } else {
          resolve(null);
        }
      });
    } catch {
      resolve(null);
    }
  });
}

async function downloadFileWithRedirects(url: string, destPath: string): Promise<void> {
  const response = await fetch(url, {
    redirect: "follow",
    headers: {
      "User-Agent": "Toolix-Media-Engine/1.0",
    },
  });

  if (!response.ok || !response.body) {
    throw new Error(`Failed to download yt-dlp binary (HTTP ${response.status})`);
  }

  const arrayBuffer = await response.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  await fs.promises.mkdir(path.dirname(destPath), { recursive: true });
  const tempPath = `${destPath}.tmp-${Date.now()}`;
  await fs.promises.writeFile(tempPath, buffer);
  if (!IS_WIN) {
    await fs.promises.chmod(tempPath, 0o755);
  }
  await fs.promises.rename(tempPath, destPath);
}

export async function ensureYtDlpBinary(): Promise<string> {
  if (cachedYtDlpPath && fs.existsSync(cachedYtDlpPath)) {
    return cachedYtDlpPath;
  }

  if (initPromise) {
    return initPromise;
  }

  initPromise = (async () => {
    try {
      // 1. Check local .bin/yt-dlp(.exe)
      if (fs.existsSync(LOCAL_YTDLP_PATH)) {
        const ver = await execVersionCheck(LOCAL_YTDLP_PATH);
        if (ver) {
          cachedYtDlpPath = LOCAL_YTDLP_PATH;
          cachedYtDlpVersion = ver;
          return LOCAL_YTDLP_PATH;
        }
      }

      // 2. Check global system yt-dlp
      const globalVer = await execVersionCheck("yt-dlp");
      if (globalVer) {
        cachedYtDlpPath = "yt-dlp";
        cachedYtDlpVersion = globalVer;
        return "yt-dlp";
      }

      // 3. Auto-download standalone yt-dlp binary into .bin/
      const downloadUrl = getDownloadUrlForPlatform();
      await downloadFileWithRedirects(downloadUrl, LOCAL_YTDLP_PATH);

      const downloadedVer = await execVersionCheck(LOCAL_YTDLP_PATH);
      if (!downloadedVer) {
        throw new Error("Downloaded yt-dlp binary failed verification.");
      }

      cachedYtDlpPath = LOCAL_YTDLP_PATH;
      cachedYtDlpVersion = downloadedVer;
      return LOCAL_YTDLP_PATH;
    } finally {
      initPromise = null;
    }
  })();

  return initPromise;
}

export async function getEngineStatus(autoInstall = false): Promise<EngineStatus> {
  let ytDlpPath = cachedYtDlpPath;
  let ytDlpVersion = cachedYtDlpVersion;

  if (!ytDlpPath) {
    if (fs.existsSync(LOCAL_YTDLP_PATH)) {
      ytDlpVersion = await execVersionCheck(LOCAL_YTDLP_PATH);
      if (ytDlpVersion) {
        ytDlpPath = LOCAL_YTDLP_PATH;
        cachedYtDlpPath = ytDlpPath;
        cachedYtDlpVersion = ytDlpVersion;
      }
    }
    if (!ytDlpPath) {
      const sysVer = await execVersionCheck("yt-dlp");
      if (sysVer) {
        ytDlpPath = "yt-dlp";
        ytDlpVersion = sysVer;
        cachedYtDlpPath = ytDlpPath;
        cachedYtDlpVersion = ytDlpVersion;
      }
    }
  }

  if (!ytDlpPath && autoInstall) {
    try {
      ytDlpPath = await ensureYtDlpBinary();
      ytDlpVersion = cachedYtDlpVersion;
    } catch {
      // handled below
    }
  }

  let ffmpegPath = getFfmpegPath();
  if (!ffmpegPath && autoInstall) {
    ffmpegPath = await ensureFfmpegBinary();
  }
  const ffmpegInstalled = Boolean(ffmpegPath);
  const auth = await detectConfiguredAuth();

  return {
    ready: Boolean(ytDlpPath),
    ytDlpInstalled: Boolean(ytDlpPath),
    ytDlpVersion: ytDlpVersion || null,
    ytDlpPath: ytDlpPath || null,
    ffmpegInstalled,
    ffmpegPath,
    cookiesConfigured: auth.configured,
    authSource: auth.source,
  };
}

interface RawYtDlpFormat {
  format_id?: string;
  format_note?: string;
  ext?: string;
  protocol?: string;
  vcodec?: string;
  acodec?: string;
  url?: string;
  width?: number | null;
  height?: number | null;
  fps?: number | null;
  filesize?: number | null;
  filesize_approx?: number | null;
  tbr?: number | null;
  vbr?: number | null;
  abr?: number | null;
  resolution?: string;
}

interface RawYtDlpInfo {
  id?: string;
  title?: string;
  description?: string;
  thumbnail?: string;
  thumbnails?: Array<{ url?: string; width?: number; height?: number }>;
  duration?: number;
  duration_string?: string;
  uploader?: string;
  channel?: string;
  creator?: string;
  uploader_url?: string;
  channel_url?: string;
  view_count?: number;
  like_count?: number;
  upload_date?: string;
  extractor?: string;
  extractor_key?: string;
  webpage_url?: string;
  url?: string;
  ext?: string;
  height?: number;
  width?: number;
  formats?: RawYtDlpFormat[];
  entries?: RawYtDlpInfo[];
}

function getQualityTagForHeight(height: number): { label: string; tag: string } {
  if (height >= 4320) return { label: "8K Ultra HD (4320p)", tag: "8K UHD" };
  if (height >= 2160) return { label: "4K Ultra HD (2160p)", tag: "4K UHD" };
  if (height >= 1440) return { label: "2K QHD (1440p)", tag: "2K QHD" };
  if (height >= 1080) return { label: "Full HD (1080p)", tag: "FHD 1080p" };
  if (height >= 720) return { label: "HD High (720p)", tag: "HD 720p" };
  if (height >= 540) return { label: "qHD (540p)", tag: "540p" };
  if (height >= 480) return { label: "Standard (480p)", tag: "SD 480p" };
  if (height >= 360) return { label: "Medium (360p)", tag: "360p" };
  if (height >= 240) return { label: "Compact (240p)", tag: "240p" };
  return { label: `Low (${height}p)`, tag: `${height}p` };
}

function estimateStreamBytes(
  fmt: RawYtDlpFormat,
  duration?: number | null
): number | null {
  if (fmt.filesize && fmt.filesize > 0) return fmt.filesize;
  if (fmt.filesize_approx && fmt.filesize_approx > 0) return fmt.filesize_approx;
  const bitrateKbps = fmt.tbr || fmt.vbr || fmt.abr;
  if (bitrateKbps && duration && duration > 0) {
    return Math.round((bitrateKbps * 1000 * duration) / 8);
  }
  return null;
}

function pickBestThumbnail(info: RawYtDlpInfo): string | null {
  if (info.thumbnail && info.thumbnail.startsWith("http")) {
    return info.thumbnail;
  }
  if (Array.isArray(info.thumbnails) && info.thumbnails.length > 0) {
    const valid = info.thumbnails.filter(
      (t) => t.url && t.url.startsWith("http")
    );
    if (valid.length > 0) {
      valid.sort((a, b) => (b.width || 0) - (a.width || 0));
      return valid[0].url || null;
    }
  }
  return null;
}

function buildVideoFormats(
  rawFormats: RawYtDlpFormat[],
  duration: number | null,
  hasFfmpeg: boolean,
  isYouTube = false
): { videoFormats: VideoFormatOption[]; previewStreamUrl: string | null; maxHeight: number | null } {
  const validVideoFormats = rawFormats.filter((f) => {
    if (f.ext === "mhtml") return false;
    const hasVideo =
      (f.vcodec && f.vcodec !== "none") ||
      (f.height && f.height > 0) ||
      (f.vcodec === undefined && f.acodec === undefined && f.ext === "mp4");
    return Boolean(hasVideo);
  });

  // Find best audio size for merge calculations
  const audioOnlyFormats = rawFormats.filter(
    (f) => f.acodec && f.acodec !== "none" && (!f.vcodec || f.vcodec === "none")
  );
  audioOnlyFormats.sort((a, b) => (b.abr || b.tbr || 0) - (a.abr || a.tbr || 0));
  const bestAudioBytes =
    audioOnlyFormats.length > 0
      ? estimateStreamBytes(audioOnlyFormats[0], duration) || 0
      : duration
      ? Math.round((128 * 1000 * duration) / 8)
      : 0;

  // Find a progressive MP4 stream for in-browser preview if available (skip YouTube IP-bound/PO-token URLs)
  const progressiveStreams = isYouTube
    ? []
    : validVideoFormats.filter(
        (f) =>
          f.url &&
          f.url.startsWith("http") &&
          f.vcodec !== "none" &&
          f.acodec &&
          f.acodec !== "none" &&
          (f.ext === "mp4" || f.ext === "webm") &&
          !f.protocol?.includes("m3u8") &&
          !f.protocol?.includes("dash")
      );
  progressiveStreams.sort((a, b) => (b.height || 0) - (a.height || 0));
  const previewStreamUrl =
    progressiveStreams.length > 0 ? progressiveStreams[0].url || null : null;

  // Group formats by normalized height tier
  const standardTiers = [4320, 2160, 1440, 1080, 720, 540, 480, 360, 240, 144];

  function normalizeTierHeight(f: RawYtDlpFormat): number | null {
    const h = f.height || 0;
    const w = f.width || 0;
    if (!h && !w) return null;
    // Handle vertical (9:16) videos like Reels, Shorts, TikTok (e.g., 1080x1920 -> 1080p tier)
    const shortSide = h > 0 && w > 0 ? Math.min(h, w) : h || w;
    for (const tier of standardTiers) {
      if (Math.abs(shortSide - tier) <= 40) {
        return tier;
      }
    }
    return h || w;
  }

  const byTier = new Map<number, RawYtDlpFormat[]>();
  for (const fmt of validVideoFormats) {
    const tier = normalizeTierHeight(fmt);
    if (!tier) continue;
    if (!byTier.has(tier)) {
      byTier.set(tier, []);
    }
    byTier.get(tier)!.push(fmt);
  }

  const videoOptions: VideoFormatOption[] = [];
  const sortedTiers = Array.from(byTier.keys()).sort((a, b) => b - a);
  const maxHeight = sortedTiers.length > 0 ? sortedTiers[0] : null;

  for (const tier of sortedTiers) {
    const candidates = byTier.get(tier)!;
    const tierHasM3u8 = candidates.some((c) => c.protocol?.includes("m3u8"));

    // Sort candidates: on YouTube prefer m3u8 (avoids GVS PO-Token 403 on DASH), otherwise prefer mp4/avc1 + high tbr/fps
    candidates.sort((a, b) => {
      if (isYouTube) {
        const aM3u8 = a.protocol?.includes("m3u8") ? 1 : 0;
        const bM3u8 = b.protocol?.includes("m3u8") ? 1 : 0;
        if (aM3u8 !== bM3u8) return bM3u8 - aM3u8;
      }
      const aHasAudio = a.acodec && a.acodec !== "none" ? 1 : 0;
      const bHasAudio = b.acodec && b.acodec !== "none" ? 1 : 0;
      if (!hasFfmpeg && aHasAudio !== bHasAudio) {
        return bHasAudio - aHasAudio;
      }
      const aIsMp4 = a.ext === "mp4" ? 1 : 0;
      const bIsMp4 = b.ext === "mp4" ? 1 : 0;
      if (aIsMp4 !== bIsMp4) return bIsMp4 - aIsMp4;
      const aFps = a.fps || 30;
      const bFps = b.fps || 30;
      if (aFps !== bFps) return bFps - aFps;
      return (b.tbr || b.vbr || 0) - (a.tbr || a.vbr || 0);
    });

    const chosen = candidates[0];
    const isProgressive = Boolean(chosen.acodec && chosen.acodec !== "none");
    const needsMerge = !isProgressive;
    const rawSize = estimateStreamBytes(chosen, duration);
    const totalSize =
      rawSize !== null
        ? needsMerge
          ? rawSize + bestAudioBytes
          : rawSize
        : null;

    const { label, tag } = getQualityTagForHeight(tier);
    const actualHeight = chosen.height || tier;
    const actualWidth =
      chosen.width || Math.round((actualHeight * 16) / 9);

    // Exact height cap: e.g. 720 for 1280x720 horizontal, or 1280 for 720x1280 vertical Shorts/Reels/TikTok
    const targetHeight = Math.max(actualHeight, tier);

    let selector: string;
    if (isYouTube && tierHasM3u8) {
      selector = hasFfmpeg
        ? `bestvideo[height<=${targetHeight}][protocol^=m3u8]+bestaudio[protocol^=m3u8]/best[height<=${targetHeight}][protocol^=m3u8]/bestvideo[height<=${targetHeight}][ext=mp4]+bestaudio[ext=m4a]/bestvideo[height<=${targetHeight}]+bestaudio/best[height<=${targetHeight}]/best`
        : `best[height<=${targetHeight}][protocol^=m3u8]/best[height<=${targetHeight}][ext=mp4]/best[height<=${targetHeight}]/best`;
    } else {
      selector = hasFfmpeg
        ? `bestvideo[height<=${targetHeight}][ext=mp4]+bestaudio[ext=m4a]/bestvideo[height<=${targetHeight}]+bestaudio/best[height<=${targetHeight}]/best`
        : `best[height<=${targetHeight}][ext=mp4]/best[height<=${targetHeight}]/best`;
    }

    videoOptions.push({
      id: `video-${tier}p`,
      label,
      qualityTag: tag,
      resolution: `${actualWidth}×${actualHeight}`,
      height: tier,
      fps: chosen.fps ? Math.round(chosen.fps) : null,
      ext: "mp4",
      vcodec: chosen.vcodec && chosen.vcodec !== "none" ? chosen.vcodec.split(".")[0] : "h264",
      acodec: isProgressive && chosen.acodec ? chosen.acodec.split(".")[0] : "aac",
      hasAudio: isProgressive || hasFfmpeg,
      needsMerge,
      filesize: totalSize,
      tbr: chosen.tbr ? Math.round(chosen.tbr) : null,
      formatSelector: selector,
      directUrl: !isYouTube && isProgressive ? chosen.url : undefined,
    });
  }

  // Always ensure at least a "Best Quality MP4" option exists (e.g. for extractors that don't report height metadata)
  if (videoOptions.length === 0) {
    const fallbackBest = validVideoFormats[validVideoFormats.length - 1];
    const fallbackSize = fallbackBest
      ? estimateStreamBytes(fallbackBest, duration)
      : null;

    videoOptions.push({
      id: "video-best",
      label: "Best Available Quality (Auto HD)",
      qualityTag: "AUTO HD",
      resolution: "Original Source",
      height: 1080,
      fps: fallbackBest?.fps ? Math.round(fallbackBest.fps) : null,
      ext: "mp4",
      vcodec: "h264",
      acodec: "aac",
      hasAudio: true,
      needsMerge: false,
      filesize: fallbackSize,
      tbr: null,
      formatSelector: isYouTube
        ? hasFfmpeg
          ? "bestvideo[protocol^=m3u8]+bestaudio[protocol^=m3u8]/best[protocol^=m3u8]/bestvideo[ext=mp4]+bestaudio[ext=m4a]/bestvideo+bestaudio/best[ext=mp4]/best"
          : "best[protocol^=m3u8]/best[ext=mp4]/best"
        : hasFfmpeg
        ? "bestvideo[ext=mp4]+bestaudio[ext=m4a]/bestvideo+bestaudio/best[ext=mp4]/best"
        : "best[ext=mp4]/best",
      directUrl: !isYouTube ? fallbackBest?.url : undefined,
    });
  }

  return { videoFormats: videoOptions, previewStreamUrl, maxHeight };
}

function buildAudioFormats(
  rawFormats: RawYtDlpFormat[],
  duration: number | null,
  isYouTube = false
): AudioFormatOption[] {
  const calcSizeForKbps = (kbps: number): number | null => {
    if (!duration || duration <= 0) return null;
    return Math.round((kbps * 1000 * duration) / 8);
  };

  // Find best native m4a / audio size if reported
  const nativeM4a = rawFormats.find(
    (f) => f.ext === "m4a" && f.acodec && f.acodec !== "none"
  );
  const nativeM4aSize = nativeM4a
    ? estimateStreamBytes(nativeM4a, duration)
    : calcSizeForKbps(160);

  const hasM3u8 = rawFormats.some((f) => f.protocol?.includes("m3u8"));
  const defaultAudioSelector =
    isYouTube && hasM3u8
      ? "bestaudio[protocol^=m3u8]/best[height<=360][protocol^=m3u8]/best[protocol^=m3u8]/bestaudio/best"
      : "bestaudio/best";
  const m4aAudioSelector =
    isYouTube && hasM3u8
      ? "bestaudio[ext=m4a][protocol^=m3u8]/bestaudio[protocol^=m3u8]/best[height<=360][protocol^=m3u8]/best[protocol^=m3u8]/bestaudio[ext=m4a]/bestaudio/best"
      : "bestaudio[ext=m4a]/bestaudio/best";

  return [
    {
      id: "audio-mp3-320",
      label: "MP3 — Studio Quality (320 kbps)",
      qualityTag: "320 kbps",
      ext: "mp3",
      bitrate: 320,
      acodec: "mp3 (LAME)",
      filesize: calcSizeForKbps(320),
      isConverted: true,
      audioQualityArg: "0",
      formatSelector: defaultAudioSelector,
    },
    {
      id: "audio-mp3-192",
      label: "MP3 — High Quality (192 kbps)",
      qualityTag: "192 kbps",
      ext: "mp3",
      bitrate: 192,
      acodec: "mp3 (LAME)",
      filesize: calcSizeForKbps(192),
      isConverted: true,
      audioQualityArg: "192K",
      formatSelector: defaultAudioSelector,
    },
    {
      id: "audio-mp3-128",
      label: "MP3 — Standard Compact (128 kbps)",
      qualityTag: "128 kbps",
      ext: "mp3",
      bitrate: 128,
      acodec: "mp3 (LAME)",
      filesize: calcSizeForKbps(128),
      isConverted: true,
      audioQualityArg: "128K",
      formatSelector: defaultAudioSelector,
    },
    {
      id: "audio-m4a-best",
      label: "M4A — Original AAC Stream",
      qualityTag: "AAC Original",
      ext: "m4a",
      bitrate: nativeM4a?.abr ? Math.round(nativeM4a.abr) : 160,
      acodec: "aac (m4a)",
      filesize: nativeM4aSize,
      isConverted: true,
      audioQualityArg: "0",
      formatSelector: m4aAudioSelector,
    },
    {
      id: "audio-wav-lossless",
      label: "WAV — Uncompressed PCM Audio",
      qualityTag: "Lossless WAV",
      ext: "wav",
      bitrate: 1411,
      acodec: "pcm_s16le",
      filesize: calcSizeForKbps(1411),
      isConverted: true,
      audioQualityArg: "0",
      formatSelector: defaultAudioSelector,
    },
    {
      id: "audio-opus-best",
      label: "OPUS — High Efficiency Web Audio",
      qualityTag: "Opus VBR",
      ext: "opus",
      bitrate: 160,
      acodec: "libopus",
      filesize: calcSizeForKbps(160),
      isConverted: true,
      audioQualityArg: "0",
      formatSelector: defaultAudioSelector,
    },
  ];
}

export interface DiagnosticExtractionReport {
  ok: boolean;
  info?: ExtractedMediaInfo;
  rawError?: string;
  warnings: string[];
  cookiesRotated: boolean;
  botBlocked: boolean;
}

function parseYtDlpWarnings(stderr: string): string[] {
  const seen = new Set<string>();
  for (const line of stderr.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("WARNING:")) continue;
    // Ignore benign codec metadata notices
    if (/Unknown codec iamf/i.test(trimmed)) continue;
    const clean = trimmed.replace(/^WARNING:\s*/, "").trim();
    if (clean) seen.add(clean);
  }
  return Array.from(seen);
}

async function runExtractionCore(
  url: string,
  includeWarnings: boolean
): Promise<{ info: ExtractedMediaInfo; stderr: string; authSource: string; commandArgs: string }> {
  const [ytDlpBin, ffmpegPath, auth] = await Promise.all([
    ensureYtDlpBinary(),
    ensureFfmpegBinary(),
    prepareYtDlpAuthArgs(),
  ]);

  const args = [
    "--dump-single-json",
    ...(includeWarnings ? [] : []),
    "--no-playlist",
    "--no-check-certificates",
    "--geo-bypass",
    ...auth.args,
  ];

  if (ffmpegPath) {
    args.push("--ffmpeg-location", ffmpegPath);
  }

  args.push("--", url);
  const commandArgs = sanitizeArgsForLog(args);

  let rawJson = "";
  let capturedStderr = "";
  let succeeded = false;

  try {
    rawJson = await new Promise<string>((resolve, reject) => {
      const proc = spawn(ytDlpBin, args, {
        windowsHide: true,
        stdio: ["ignore", "pipe", "pipe"],
      });

      let stdout = "";
      let stderr = "";

      const timeout = setTimeout(() => {
        proc.kill();
        capturedStderr = stderr;
        const tErr = new Error("Media extraction timed out after 45 seconds.") as Error & {
          stderr?: string;
          authSource?: string;
          commandArgs?: string;
          ffmpegReady?: boolean;
        };
        tErr.stderr = stderr;
        tErr.authSource = auth.source;
        tErr.commandArgs = commandArgs;
        tErr.ffmpegReady = Boolean(ffmpegPath);
        reject(tErr);
      }, 45000);

      proc.stdout.on("data", (chunk) => {
        stdout += chunk.toString();
      });

      proc.stderr.on("data", (chunk) => {
        stderr += chunk.toString();
      });

      proc.on("error", (err) => {
        clearTimeout(timeout);
        capturedStderr = stderr;
        const sErr = new Error(`Failed to execute yt-dlp: ${err.message}`) as Error & {
          stderr?: string;
          authSource?: string;
          commandArgs?: string;
          ffmpegReady?: boolean;
        };
        sErr.stderr = stderr;
        sErr.authSource = auth.source;
        sErr.commandArgs = commandArgs;
        sErr.ffmpegReady = Boolean(ffmpegPath);
        reject(sErr);
      });

      proc.on("close", (code) => {
        clearTimeout(timeout);
        capturedStderr = stderr;
        if (code === 0 && stdout.trim()) {
          succeeded = true;
          resolve(stdout.trim());
        } else {
          const cleanErr =
            stderr
              .split("\n")
              .find((line) => line.includes("ERROR:"))
              ?.replace(/^ERROR:\s*(\[[^\]]+\]\s*[^:]+:\s*)?/, "") ||
            stderr.trim() ||
            `yt-dlp exited with code ${code}`;
          const errObj = new Error(cleanErr) as Error & {
            stderr?: string;
            authSource?: string;
            commandArgs?: string;
            ffmpegReady?: boolean;
          };
          errObj.stderr = stderr;
          errObj.authSource = auth.source;
          errObj.commandArgs = commandArgs;
          errObj.ffmpegReady = Boolean(ffmpegPath);
          reject(errObj);
        }
      });
    });
  } finally {
    await auth.finish({ succeeded, stderr: capturedStderr });
  }

  let parsed: RawYtDlpInfo = JSON.parse(rawJson);

  // If the URL was a multi-entry post (e.g., Instagram carousel or X post), unwrap first entry
  if (
    (!parsed.formats || parsed.formats.length === 0) &&
    Array.isArray(parsed.entries) &&
    parsed.entries.length > 0
  ) {
    const firstEntry = parsed.entries[0];
    parsed = {
      ...parsed,
      ...firstEntry,
      title: firstEntry.title || parsed.title,
      uploader: firstEntry.uploader || parsed.uploader,
      thumbnail: firstEntry.thumbnail || parsed.thumbnail,
    };
  }

  const rawFormats: RawYtDlpFormat[] = Array.isArray(parsed.formats)
    ? parsed.formats
    : parsed.url
    ? [
        {
          format_id: "default",
          url: parsed.url,
          ext: parsed.ext || "mp4",
          height: parsed.height || 1080,
          width: parsed.width || 1920,
          vcodec: "h264",
          acodec: "aac",
        },
      ]
    : [];

  const duration = typeof parsed.duration === "number" ? parsed.duration : null;
  const platform = detectPlatform(parsed.webpage_url || url);
  const isYouTube =
    platform.id === "youtube" ||
    /youtube/i.test(parsed.extractor_key || parsed.extractor || "");
  const { videoFormats, previewStreamUrl, maxHeight } = buildVideoFormats(
    rawFormats,
    duration,
    Boolean(ffmpegPath),
    isYouTube
  );
  const audioFormats = buildAudioFormats(rawFormats, duration, isYouTube);

  return {
    stderr: capturedStderr,
    authSource: auth.source,
    commandArgs,
    info: {
      id: parsed.id || crypto.randomUUID(),
      url,
      webpageUrl: parsed.webpage_url || url,
      title: parsed.title || `${platform.name} Media`,
      description: parsed.description ? parsed.description.slice(0, 500) : null,
      thumbnail: pickBestThumbnail(parsed),
      duration,
      durationString: parsed.duration_string || formatDuration(duration),
      uploader: parsed.uploader || parsed.channel || parsed.creator || null,
      uploaderUrl: parsed.uploader_url || parsed.channel_url || null,
      viewCount: typeof parsed.view_count === "number" ? parsed.view_count : null,
      likeCount: typeof parsed.like_count === "number" ? parsed.like_count : null,
      uploadDate: parsed.upload_date || null,
      platformId: platform.id,
      extractor: parsed.extractor_key || parsed.extractor || platform.name,
      maxHeight,
      previewStreamUrl,
      videoFormats,
      audioFormats,
    },
  };
}

export async function extractMediaInfo(url: string): Promise<ExtractedMediaInfo> {
  try {
    const { info } = await runExtractionCore(url, true);
    return info;
  } catch (err: unknown) {
    const rawMsg = err instanceof Error ? err.message : "Failed to extract media.";
    const rich = err as {
      stderr?: string;
      authSource?: string;
      commandArgs?: string;
      ffmpegReady?: boolean;
    };
    const stderr = typeof rich?.stderr === "string" ? rich.stderr : "";
    const warnings = parseYtDlpWarnings(stderr);
    throw new YtDlpExecutionError(formatUserFacingYtDlpError(rawMsg), {
      errorCode: classifyYtDlpErrorCode(rawMsg, stderr),
      rawError: rawMsg,
      stderr: stderr || undefined,
      warnings: warnings.length > 0 ? warnings : undefined,
      commandArgs: rich?.commandArgs,
      authSource: rich?.authSource,
      cookiesRotated: /cookies are no longer valid/i.test(stderr),
      ytDlpVersion: cachedYtDlpVersion || undefined,
      ffmpegReady: rich?.ffmpegReady ?? Boolean(getFfmpegPath()),
      runtimeEnv: IS_VERCEL ? "vercel" : "local",
    });
  }
}

export async function diagnoseMediaExtraction(
  url: string
): Promise<DiagnosticExtractionReport> {
  try {
    const { info, stderr } = await runExtractionCore(url, true);
    const warnings = parseYtDlpWarnings(stderr);
    return {
      ok: true,
      info,
      warnings,
      cookiesRotated: /cookies are no longer valid/i.test(stderr),
      botBlocked: false,
    };
  } catch (err: unknown) {
    const rawError =
      err instanceof Error ? err.message : "Media extraction test failed.";
    const stderr =
      err && typeof err === "object" && "stderr" in err && typeof err.stderr === "string"
        ? err.stderr
        : rawError;
    const warnings = parseYtDlpWarnings(stderr);
    return {
      ok: false,
      rawError,
      warnings,
      cookiesRotated: /cookies are no longer valid/i.test(stderr),
      botBlocked: /not a bot|sign in to confirm/i.test(stderr),
    };
  }
}

export interface DownloadJobParams {
  url: string;
  mode: "video" | "audio";
  formatSelector?: string;
  ext?: string;
  audioQualityArg?: string;
  title?: string;
  qualityLabel?: string;
}

export interface DownloadedTempFile {
  filePath: string;
  tempDir: string;
  filename: string;
  mimeType: string;
  size: number;
  cleanup: () => Promise<void>;
}

const MIME_BY_EXT: Record<string, string> = {
  mp4: "video/mp4",
  webm: "video/webm",
  mkv: "video/x-matroska",
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  wav: "audio/wav",
  opus: "audio/opus",
  ogg: "audio/ogg",
};

export async function downloadMediaToTempFile(
  params: DownloadJobParams
): Promise<DownloadedTempFile> {
  const [ytDlpBin, ffmpegPath, auth] = await Promise.all([
    ensureYtDlpBinary(),
    ensureFfmpegBinary(),
    prepareYtDlpAuthArgs(),
  ]);

  const tempDir = await fs.promises.mkdtemp(
    path.join(os.tmpdir(), "toolix-dl-")
  );

  const cleanup = async () => {
    try {
      await fs.promises.rm(tempDir, { recursive: true, force: true });
    } catch {
      // ignore cleanup errors
    }
  };

  try {
    const outputTemplate = path.join(tempDir, "media.%(ext)s");
    const isYouTube = detectPlatform(params.url).id === "youtube";

    const buildDownloadArgs = (selectorOverride?: string): string[] => {
      const a: string[] = [
        "--no-playlist",
        "--no-check-certificates",
        "--geo-bypass",
        "--no-part",
        "--concurrent-fragments",
        "4",
        ...auth.args,
      ];

      if (ffmpegPath) {
        a.push("--ffmpeg-location", ffmpegPath);
      }

      if (params.mode === "audio") {
        const targetExt = params.ext || "mp3";
        const qualityArg = params.audioQualityArg || "0";
        const defaultAudioSel = isYouTube
          ? "bestaudio[protocol^=m3u8]/best[height<=360][protocol^=m3u8]/best[protocol^=m3u8]/bestaudio/best"
          : "bestaudio/best";
        a.push("-f", selectorOverride || params.formatSelector || defaultAudioSel);

        if (ffmpegPath) {
          a.push(
            "-x",
            "--audio-format",
            targetExt,
            "--audio-quality",
            qualityArg
          );
        }
      } else {
        const targetExt = params.ext || "mp4";
        const defaultVideoSel = isYouTube
          ? ffmpegPath
            ? "bestvideo[protocol^=m3u8]+bestaudio[protocol^=m3u8]/best[protocol^=m3u8]/bestvideo[ext=mp4]+bestaudio[ext=m4a]/bestvideo+bestaudio/best[ext=mp4]/best"
            : "best[protocol^=m3u8]/best[ext=mp4]/best"
          : ffmpegPath
          ? "bestvideo[ext=mp4]+bestaudio[ext=m4a]/bestvideo+bestaudio/best[ext=mp4]/best"
          : "best[ext=mp4]/best";

        a.push("-f", selectorOverride || params.formatSelector || defaultVideoSel);
        if (ffmpegPath) {
          a.push("--merge-output-format", targetExt);
        }
      }

      a.push("-o", outputTemplate, "--", params.url);
      return a;
    };

    const runYtDlpDownload = (dlArgs: string[]) =>
      new Promise<{ stderr: string }>((resolve, reject) => {
        const proc = spawn(ytDlpBin, dlArgs, {
          windowsHide: true,
          stdio: ["ignore", "pipe", "pipe"],
        });

        let stderr = "";
        const timeout = setTimeout(() => {
          proc.kill();
          const tErr = new Error("Download timed out after 5 minutes.") as Error & {
            stderr?: string;
          };
          tErr.stderr = stderr;
          reject(tErr);
        }, 5 * 60 * 1000);

        proc.stderr.on("data", (chunk) => {
          stderr += chunk.toString();
        });

        proc.on("error", (err) => {
          clearTimeout(timeout);
          const sErr = new Error(
            `Failed to start yt-dlp download: ${err.message}`
          ) as Error & { stderr?: string };
          sErr.stderr = stderr;
          reject(sErr);
        });

        proc.on("close", (code) => {
          clearTimeout(timeout);
          if (code === 0) {
            resolve({ stderr });
          } else {
            const cleanErr =
              stderr
                .split("\n")
                .find((line) => line.includes("ERROR:"))
                ?.replace(/^ERROR:\s*(\[[^\]]+\]\s*[^:]+:\s*)?/, "") ||
              stderr.trim() ||
              `Download failed with exit code ${code}`;
            const cErr = new Error(cleanErr) as Error & { stderr?: string };
            cErr.stderr = stderr;
            reject(cErr);
          }
        });
      });

    let dlSucceeded = false;
    let dlStderr = "";
    const initialArgs = buildDownloadArgs();
    const initialSelectorIdx = initialArgs.indexOf("-f");
    const activeSelector =
      initialSelectorIdx >= 0 ? initialArgs[initialSelectorIdx + 1] : params.formatSelector;

    try {
      try {
        const res = await runYtDlpDownload(initialArgs);
        dlSucceeded = true;
        dlStderr = res.stderr;
      } catch (firstErr: unknown) {
        const rawMsg =
          firstErr instanceof Error ? firstErr.message : String(firstErr);
        dlStderr =
          firstErr &&
          typeof firstErr === "object" &&
          "stderr" in firstErr &&
          typeof firstErr.stderr === "string"
            ? firstErr.stderr
            : rawMsg;

        const selectorAlreadyHlsFirst =
          Boolean(
            params.formatSelector?.trim().startsWith("bestvideo[") &&
              params.formatSelector?.split("/")[0]?.includes("m3u8")
          ) ||
          Boolean(
            params.formatSelector?.trim().startsWith("bestaudio[protocol^=m3u8]")
          );

        // Automatic HLS m3u8 retry if YouTube rejected DASH stream with 403 Forbidden (e.g. GVS PO-Token on 4K or old history entry)
        if (
          isYouTube &&
          !selectorAlreadyHlsFirst &&
          /403|unable to download video data/i.test(rawMsg)
        ) {
          const leftover = await fs.promises.readdir(tempDir).catch(() => []);
          await Promise.all(
            leftover.map((f) =>
              fs.promises.rm(path.join(tempDir, f), { force: true }).catch(() => {})
            )
          );

          const heightMatch = params.formatSelector?.match(/height<=(\d+)/);
          const heightCap = heightMatch ? Number(heightMatch[1]) : null;
          const fallbackSelector =
            params.mode === "audio"
              ? "bestaudio[protocol^=m3u8]/best[height<=360][protocol^=m3u8]/best[protocol^=m3u8]"
              : heightCap
              ? `bestvideo[height<=${heightCap}][protocol^=m3u8]+bestaudio[protocol^=m3u8]/best[height<=${heightCap}][protocol^=m3u8]/best[protocol^=m3u8]`
              : "bestvideo[protocol^=m3u8]+bestaudio[protocol^=m3u8]/best[protocol^=m3u8]";

          const retryArgs = buildDownloadArgs(fallbackSelector);
          try {
            const retryRes = await runYtDlpDownload(retryArgs);
            dlSucceeded = true;
            dlStderr = retryRes.stderr;
          } catch (retryErr: unknown) {
            const retryMsg =
              retryErr instanceof Error ? retryErr.message : rawMsg;
            const retryStderr =
              retryErr &&
              typeof retryErr === "object" &&
              "stderr" in retryErr &&
              typeof retryErr.stderr === "string"
                ? `${dlStderr}\n--- [HLS Fallback Retry] ---\n${retryErr.stderr}`
                : dlStderr;
            const warnings = parseYtDlpWarnings(retryStderr);
            throw new YtDlpExecutionError(formatUserFacingYtDlpError(retryMsg), {
              errorCode: classifyYtDlpErrorCode(retryMsg, retryStderr),
              rawError: retryMsg,
              stderr: retryStderr || undefined,
              warnings: warnings.length > 0 ? warnings : undefined,
              formatSelector: fallbackSelector,
              commandArgs: sanitizeArgsForLog(retryArgs),
              authSource: auth.source,
              cookiesRotated: /cookies are no longer valid/i.test(retryStderr),
              retriedHls: true,
              ytDlpVersion: cachedYtDlpVersion || undefined,
              ffmpegReady: Boolean(ffmpegPath),
              runtimeEnv: IS_VERCEL ? "vercel" : "local",
            });
          }
        } else {
          const warnings = parseYtDlpWarnings(dlStderr);
          throw new YtDlpExecutionError(formatUserFacingYtDlpError(rawMsg), {
            errorCode: classifyYtDlpErrorCode(rawMsg, dlStderr),
            rawError: rawMsg,
            stderr: dlStderr || undefined,
            warnings: warnings.length > 0 ? warnings : undefined,
            formatSelector: activeSelector,
            commandArgs: sanitizeArgsForLog(initialArgs),
            authSource: auth.source,
            cookiesRotated: /cookies are no longer valid/i.test(dlStderr),
            retriedHls: false,
            ytDlpVersion: cachedYtDlpVersion || undefined,
            ffmpegReady: Boolean(ffmpegPath),
            runtimeEnv: IS_VERCEL ? "vercel" : "local",
          });
        }
      }
    } finally {
      await auth.finish({ succeeded: dlSucceeded, stderr: dlStderr });
    }

    const files = await fs.promises.readdir(tempDir);
    const mediaFile = files.find((f) => f.startsWith("media."));
    if (!mediaFile) {
      throw new Error("Download finished, but output media file was not found.");
    }

    const filePath = path.join(tempDir, mediaFile);
    const stat = await fs.promises.stat(filePath);
    const actualExt = path.extname(mediaFile).replace(/^\./, "").toLowerCase() || "mp4";
    const mimeType = MIME_BY_EXT[actualExt] || "application/octet-stream";

    const baseTitle = sanitizeFilename(params.title || "toolix-media");
    const suffix = params.qualityLabel
      ? ` (${sanitizeFilename(params.qualityLabel, 24)})`
      : "";
    const filename = `${baseTitle}${suffix}.${actualExt}`;

    return {
      filePath,
      tempDir,
      filename,
      mimeType,
      size: stat.size,
      cleanup,
    };
  } catch (err) {
    await cleanup();
    throw err;
  }
}
