import { NextRequest, NextResponse } from "next/server";
import { detectPlatform, normalizeMediaUrl } from "@/lib/platforms";
import { extractErrorDebugDetails, extractMediaInfo } from "@/lib/ytdlp";
import { extractVisitorMeta, recordTelemetryEvent } from "@/lib/analytics";
import { isRequestAdminAuthorized } from "@/lib/adminAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const startedAt = Date.now();
  const meta = extractVisitorMeta(req);
  let targetUrl = "";
  let skipTracking = false;

  try {
    const body = await req.json();
    skipTracking =
      body?.adminExtract === true && isRequestAdminAuthorized(req);
    const rawUrl = typeof body?.url === "string" ? body.url : "";
    const normalizedUrl = normalizeMediaUrl(rawUrl);

    if (!normalizedUrl) {
      return NextResponse.json(
        {
          error:
            "Please enter a valid video or audio URL (e.g., https://www.youtube.com/watch?v=...)",
        },
        { status: 400 }
      );
    }

    targetUrl = normalizedUrl;
    const info = await extractMediaInfo(normalizedUrl);

    if (!skipTracking) {
      await recordTelemetryEvent({
        type: "extract",
        status: "success",
        meta,
        path: "/api/extract",
        url: normalizedUrl,
        title: info.title,
        uploader: info.uploader,
        thumbnail: info.thumbnail,
        platformId: info.platformId,
        formatSelector: info.videoFormats[0]?.formatSelector,
        qualityLabel: info.maxHeight ? `Max ${info.maxHeight}p` : undefined,
        durationMs: Date.now() - startedAt,
      }).catch(() => {});
    }

    return NextResponse.json(info);
  } catch (err: unknown) {
    const publicMessage =
      err instanceof Error
        ? err.message
        : "Failed to extract media information from the provided URL.";

    if (targetUrl && !skipTracking) {
      const platform = detectPlatform(targetUrl);
      const debugDetails = extractErrorDebugDetails(err);
      await recordTelemetryEvent({
        type: "extract",
        status: "error",
        meta,
        path: "/api/extract",
        url: targetUrl,
        platformId: platform.id,
        durationMs: Date.now() - startedAt,
        errorMessage: debugDetails.rawError || publicMessage,
        errorDetails: debugDetails,
      }).catch(() => {});
    }

    return NextResponse.json({ error: publicMessage }, { status: 422 });
  }
}
