import { NextRequest, NextResponse } from "next/server";
import { getEngineStatus } from "@/lib/ytdlp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const autoInstall = req.nextUrl.searchParams.get("init") === "true";
    const status = await getEngineStatus(autoInstall);
    return NextResponse.json(status);
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to check engine status";
    return NextResponse.json(
      {
        ready: false,
        ytDlpInstalled: false,
        ytDlpVersion: null,
        ytDlpPath: null,
        ffmpegInstalled: false,
        ffmpegPath: null,
        error: message,
      },
      { status: 500 }
    );
  }
}
