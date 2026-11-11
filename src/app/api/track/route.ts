import { NextRequest, NextResponse } from "next/server";
import { extractVisitorMeta, recordTelemetryEvent } from "@/lib/analytics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const path =
      typeof body?.path === "string" && body.path.startsWith("/")
        ? body.path.slice(0, 120)
        : "/";
    const referrer =
      typeof body?.referrer === "string" ? body.referrer.slice(0, 300) : null;

    const meta = extractVisitorMeta(req, referrer);
    await recordTelemetryEvent({
      type: "visit",
      status: "success",
      meta,
      path,
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
