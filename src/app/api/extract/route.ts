import { NextRequest, NextResponse } from "next/server";
import { normalizeMediaUrl } from "@/lib/platforms";
import { extractMediaInfo } from "@/lib/ytdlp";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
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

    const info = await extractMediaInfo(normalizedUrl);
    return NextResponse.json(info);
  } catch (err: unknown) {
    const message =
      err instanceof Error
        ? err.message
        : "Failed to extract media information from the provided URL.";
    return NextResponse.json({ error: message }, { status: 422 });
  }
}
