import { NextRequest, NextResponse } from "next/server";
import { isRequestAdminAuthorized } from "@/lib/adminAuth";
import {
  clearAllTelemetryData,
  deleteDownloadHistoryItem,
  getDashboardAnalytics,
} from "@/lib/analytics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!isRequestAdminAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const sp = req.nextUrl.searchParams;
    const data = await getDashboardAnalytics({
      days: Number(sp.get("days") || 30),
      type: sp.get("type") || "all",
      status: sp.get("status") || "all",
      platform: sp.get("platform") || "all",
      search: sp.get("q") || "",
    });
    return NextResponse.json(data, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to load analytics data.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  if (!isRequestAdminAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const sp = req.nextUrl.searchParams;
    const historyId = sp.get("id");
    if (historyId) {
      await deleteDownloadHistoryItem(historyId);
      return NextResponse.json({ ok: true });
    }

    const rawScope = sp.get("scope");
    const scope =
      rawScope === "events" || rawScope === "downloads" ? rawScope : "all";
    await clearAllTelemetryData(scope);
    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to clear analytics data.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
