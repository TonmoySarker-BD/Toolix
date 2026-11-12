import { NextRequest, NextResponse } from "next/server";
import { extractVisitorMeta, recordTelemetryEvent } from "@/lib/analytics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const path =
      typeof body?.path === "string" && body.path.startsWith("/")
        ? body.path.slice(0, 180)
        : "/";
    const referrer =
      typeof body?.referrer === "string" ? body.referrer.slice(0, 320) : null;

    const meta = extractVisitorMeta(req, {
      referrer,
      ipv4: typeof body?.ipv4 === "string" ? body.ipv4 : null,
      ipv6: typeof body?.ipv6 === "string" ? body.ipv6 : null,
      timezone: typeof body?.timezone === "string" ? body.timezone : null,
      language: typeof body?.language === "string" ? body.language : null,
      screen: typeof body?.screen === "string" ? body.screen : null,
      network: typeof body?.network === "string" ? body.network : null,
    });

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
