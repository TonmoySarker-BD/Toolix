import { NextRequest, NextResponse } from "next/server";
import { isRequestAdminAuthorized } from "@/lib/adminAuth";
import {
  getDynamicAdminSettings,
  invalidateDynamicSettingsCache,
  saveDynamicAdminSettings,
} from "@/lib/analytics";
import { normalizeMediaUrl } from "@/lib/platforms";
import {
  extractMediaInfo,
  getEngineStatus,
  normalizeCookiesContent,
  validateProxyUrl,
} from "@/lib/ytdlp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

function summarizeCookies(text: string): {
  hasCookies: boolean;
  cookieRows: number;
} {
  const trimmed = text.trim();
  if (!trimmed) return { hasCookies: false, cookieRows: 0 };
  const rows = trimmed
    .split("\n")
    .filter((line) => {
      const l = line.trim();
      return l && (!l.startsWith("#") || l.startsWith("#HttpOnly_"));
    }).length;
  return { hasCookies: true, cookieRows: rows };
}

export async function GET(req: NextRequest) {
  if (!isRequestAdminAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [engine, dyn] = await Promise.all([
      getEngineStatus(true),
      getDynamicAdminSettings(),
    ]);
    const summary = summarizeCookies(dyn.cookiesText);

    return NextResponse.json(
      {
        engine,
        dynamicSettings: {
          hasCookies: summary.hasCookies,
          cookieRows: summary.cookieRows,
          proxyUrl: dyn.proxyUrl || "",
          envProxyConfigured: Boolean(process.env.YTDLP_PROXY?.trim()),
          updatedAt: dyn.updatedAt,
        },
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to load engine settings.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  if (!isRequestAdminAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const action = typeof body?.action === "string" ? body.action : "save";

  if (action === "test") {
    const rawUrl = typeof body?.testUrl === "string" ? body.testUrl : "";
    const normalized = normalizeMediaUrl(rawUrl);
    if (!normalized) {
      return NextResponse.json(
        { ok: false, error: "Please enter a valid http/https media URL." },
        { status: 400 }
      );
    }

    const startedAt = Date.now();
    try {
      const info = await extractMediaInfo(normalized);
      return NextResponse.json({
        ok: true,
        latencyMs: Date.now() - startedAt,
        title: info.title,
        uploader: info.uploader,
        platformId: info.platformId,
        extractor: info.extractor,
        maxHeight: info.maxHeight,
        videoFormatsCount: info.videoFormats.length,
        audioFormatsCount: info.audioFormats.length,
      });
    } catch (err: unknown) {
      return NextResponse.json({
        ok: false,
        latencyMs: Date.now() - startedAt,
        error:
          err instanceof Error ? err.message : "Media extraction test failed.",
      });
    }
  }

  // Save dynamic admin settings
  try {
    const updatePayload: { cookiesText?: string; proxyUrl?: string } = {};

    if (body?.clearCookies === true) {
      updatePayload.cookiesText = "";
    } else if (typeof body?.cookiesText === "string" && body.cookiesText.trim()) {
      updatePayload.cookiesText = normalizeCookiesContent(body.cookiesText);
    }

    if (typeof body?.proxyUrl === "string") {
      updatePayload.proxyUrl = validateProxyUrl(body.proxyUrl);
    }

    const result = await saveDynamicAdminSettings(updatePayload);
    invalidateDynamicSettingsCache();
    const engine = await getEngineStatus(false);
    const summary = summarizeCookies(result.settings.cookiesText);

    return NextResponse.json({
      ok: true,
      savedToMongo: result.savedToMongo,
      engine,
      dynamicSettings: {
        hasCookies: summary.hasCookies,
        cookieRows: summary.cookieRows,
        proxyUrl: result.settings.proxyUrl,
        envProxyConfigured: Boolean(process.env.YTDLP_PROXY?.trim()),
        updatedAt: result.settings.updatedAt,
      },
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to save admin settings.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
