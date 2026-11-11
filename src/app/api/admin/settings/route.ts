import { NextRequest, NextResponse } from "next/server";
import { isRequestAdminAuthorized } from "@/lib/adminAuth";
import {
  getDynamicAdminSettings,
  invalidateDynamicSettingsCache,
  saveDynamicAdminSettings,
} from "@/lib/analytics";
import { normalizeMediaUrl } from "@/lib/platforms";
import {
  diagnoseMediaExtraction,
  getEngineStatus,
  inspectCookiesHealth,
  normalizeCookiesContent,
  validateProxyUrl,
} from "@/lib/ytdlp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  if (!isRequestAdminAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [engine, dyn] = await Promise.all([
      getEngineStatus(true),
      getDynamicAdminSettings(),
    ]);
    const health = inspectCookiesHealth(dyn.cookiesText);

    return NextResponse.json(
      {
        engine,
        dynamicSettings: {
          hasCookies: health.hasCookies,
          cookieRows: health.cookieRows,
          youtubeCookiesCount: health.youtubeCookiesCount,
          hasYouTubeLoginTokens: health.hasYouTubeLoginTokens,
          expiredCookiesCount: health.expiredCookiesCount,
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
    const report = await diagnoseMediaExtraction(normalized);
    if (report.ok && report.info) {
      return NextResponse.json({
        ok: true,
        latencyMs: Date.now() - startedAt,
        title: report.info.title,
        uploader: report.info.uploader,
        platformId: report.info.platformId,
        extractor: report.info.extractor,
        maxHeight: report.info.maxHeight,
        videoFormatsCount: report.info.videoFormats.length,
        audioFormatsCount: report.info.audioFormats.length,
        warnings: report.warnings,
        cookiesRotated: report.cookiesRotated,
      });
    }

    return NextResponse.json({
      ok: false,
      latencyMs: Date.now() - startedAt,
      error: report.rawError || "Media extraction test failed.",
      warnings: report.warnings,
      cookiesRotated: report.cookiesRotated,
      botBlocked: report.botBlocked,
    });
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
    const health = inspectCookiesHealth(result.settings.cookiesText);

    return NextResponse.json({
      ok: true,
      savedToMongo: result.savedToMongo,
      engine,
      dynamicSettings: {
        hasCookies: health.hasCookies,
        cookieRows: health.cookieRows,
        youtubeCookiesCount: health.youtubeCookiesCount,
        hasYouTubeLoginTokens: health.hasYouTubeLoginTokens,
        expiredCookiesCount: health.expiredCookiesCount,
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
