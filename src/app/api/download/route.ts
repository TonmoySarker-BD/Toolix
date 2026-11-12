import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import { detectPlatform, normalizeMediaUrl } from "@/lib/platforms";
import {
  downloadMediaToTempFile,
  DownloadJobParams,
  extractErrorDebugDetails,
} from "@/lib/ytdlp";
import {
  extractVisitorMeta,
  recordDownloadHistory,
  recordTelemetryEvent,
} from "@/lib/analytics";
import { isRequestAdminAuthorized } from "@/lib/adminAuth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

interface ExtendedDownloadParams extends DownloadJobParams {
  uploader?: string | null;
  thumbnail?: string | null;
  mediaDuration?: number | null;
  adminDownload?: boolean;
}

async function handleDownload(
  req: NextRequest,
  params: ExtendedDownloadParams
) {
  const startedAt = Date.now();
  const meta = extractVisitorMeta(req);
  const skipTracking =
    params.adminDownload === true && isRequestAdminAuthorized(req);

  const normalizedUrl = normalizeMediaUrl(params.url);
  if (!normalizedUrl) {
    return NextResponse.json(
      { error: "Invalid media URL provided." },
      { status: 400 }
    );
  }

  const platform = detectPlatform(normalizedUrl);

  let downloaded;
  try {
    downloaded = await downloadMediaToTempFile({
      url: normalizedUrl,
      mode: params.mode,
      formatSelector: params.formatSelector,
      ext: params.ext,
      audioQualityArg: params.audioQualityArg,
      title: params.title,
      qualityLabel: params.qualityLabel,
    });
  } catch (err: unknown) {
    const publicMessage =
      err instanceof Error ? err.message : "Failed to download media.";
    if (!skipTracking) {
      const debugDetails = extractErrorDebugDetails(err, params.formatSelector);
      await recordTelemetryEvent({
        type: "download",
        status: "error",
        meta,
        path: "/api/download",
        url: normalizedUrl,
        title: params.title,
        uploader: params.uploader,
        thumbnail: params.thumbnail,
        platformId: platform.id,
        mode: params.mode,
        formatSelector: params.formatSelector,
        audioQualityArg: params.audioQualityArg,
        qualityLabel: params.qualityLabel,
        ext: params.ext,
        durationMs: Date.now() - startedAt,
        errorMessage: debugDetails.rawError || publicMessage,
        errorDetails: debugDetails,
      }).catch(() => {});
    }
    throw err;
  }

  const actualExt =
    downloaded.filename.split(".").pop()?.toLowerCase() || params.ext || "mp4";
  const elapsedMs = Date.now() - startedAt;

  if (!skipTracking) {
    await Promise.all([
      recordTelemetryEvent({
        type: "download",
        status: "success",
        meta,
        path: "/api/download",
        url: normalizedUrl,
        title: params.title || downloaded.filename,
        uploader: params.uploader,
        thumbnail: params.thumbnail,
        platformId: platform.id,
        mode: params.mode,
        formatSelector: params.formatSelector,
        audioQualityArg: params.audioQualityArg,
        qualityLabel: params.qualityLabel,
        ext: actualExt,
        filesize: downloaded.size,
        durationMs: elapsedMs,
      }),
      recordDownloadHistory({
        meta,
        url: normalizedUrl,
        title: params.title || downloaded.filename,
        uploader: params.uploader,
        thumbnail: params.thumbnail,
        mediaDuration: params.mediaDuration,
        platformId: platform.id,
        mode: params.mode,
        formatSelector: params.formatSelector,
        ext: actualExt,
        audioQualityArg: params.audioQualityArg,
        qualityLabel:
          params.qualityLabel ||
          (params.mode === "audio"
            ? actualExt.toUpperCase()
            : `${actualExt.toUpperCase()} HD`),
        filename: downloaded.filename,
        filesize: downloaded.size,
        durationMs: elapsedMs,
      }),
    ]).catch(() => {});
  }

  const nodeStream = fs.createReadStream(downloaded.filePath);
  let cleanedUp = false;
  const safeCleanup = async () => {
    if (cleanedUp) return;
    cleanedUp = true;
    await downloaded.cleanup();
  };

  const webStream = new ReadableStream({
    start(controller) {
      nodeStream.on("data", (chunk: Buffer | string) => {
        const buf = typeof chunk === "string" ? Buffer.from(chunk) : chunk;
        controller.enqueue(new Uint8Array(buf));
      });
      nodeStream.on("end", async () => {
        controller.close();
        await safeCleanup();
      });
      nodeStream.on("error", async (err) => {
        controller.error(err);
        await safeCleanup();
      });
    },
    async cancel() {
      nodeStream.destroy();
      await safeCleanup();
    },
  });

  const asciiFallback = downloaded.filename.replace(/[^\x20-\x7E]/g, "_");
  const encodedFilename = encodeURIComponent(downloaded.filename);

  return new NextResponse(webStream, {
    status: 200,
    headers: {
      "Content-Type": downloaded.mimeType,
      "Content-Length": String(downloaded.size),
      "Content-Disposition": `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodedFilename}`,
      "Cache-Control": "no-store",
    },
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    return await handleDownload(req, {
      url: String(body.url || ""),
      mode: body.mode === "audio" ? "audio" : "video",
      formatSelector: body.formatSelector
        ? String(body.formatSelector)
        : undefined,
      ext: body.ext ? String(body.ext) : undefined,
      audioQualityArg: body.audioQualityArg
        ? String(body.audioQualityArg)
        : undefined,
      title: body.title ? String(body.title) : undefined,
      uploader: typeof body.uploader === "string" ? body.uploader : null,
      thumbnail: typeof body.thumbnail === "string" ? body.thumbnail : null,
      mediaDuration:
        typeof body.mediaDuration === "number" ? body.mediaDuration : null,
      qualityLabel: body.qualityLabel ? String(body.qualityLabel) : undefined,
      adminDownload: body.adminDownload === true,
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to download media.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    return await handleDownload(req, {
      url: sp.get("url") || "",
      mode: sp.get("mode") === "audio" ? "audio" : "video",
      formatSelector: sp.get("formatSelector") || undefined,
      ext: sp.get("ext") || undefined,
      audioQualityArg: sp.get("audioQualityArg") || undefined,
      title: sp.get("title") || undefined,
      qualityLabel: sp.get("qualityLabel") || undefined,
      adminDownload: sp.get("adminDownload") === "true",
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to download media.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
