import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import { normalizeMediaUrl } from "@/lib/platforms";
import { downloadMediaToTempFile, DownloadJobParams } from "@/lib/ytdlp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function handleDownload(params: DownloadJobParams) {
  const normalizedUrl = normalizeMediaUrl(params.url);
  if (!normalizedUrl) {
    return NextResponse.json(
      { error: "Invalid media URL provided." },
      { status: 400 }
    );
  }

  const downloaded = await downloadMediaToTempFile({
    ...params,
    url: normalizedUrl,
  });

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
    return await handleDownload({
      url: String(body.url || ""),
      mode: body.mode === "audio" ? "audio" : "video",
      formatSelector: body.formatSelector ? String(body.formatSelector) : undefined,
      ext: body.ext ? String(body.ext) : undefined,
      audioQualityArg: body.audioQualityArg ? String(body.audioQualityArg) : undefined,
      title: body.title ? String(body.title) : undefined,
      qualityLabel: body.qualityLabel ? String(body.qualityLabel) : undefined,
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
    return await handleDownload({
      url: sp.get("url") || "",
      mode: sp.get("mode") === "audio" ? "audio" : "video",
      formatSelector: sp.get("formatSelector") || undefined,
      ext: sp.get("ext") || undefined,
      audioQualityArg: sp.get("audioQualityArg") || undefined,
      title: sp.get("title") || undefined,
      qualityLabel: sp.get("qualityLabel") || undefined,
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to download media.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
