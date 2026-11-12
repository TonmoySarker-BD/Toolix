import { NextRequest, NextResponse } from "next/server";
import { isRequestAdminAuthorized } from "@/lib/adminAuth";
import {
  clearAllTelemetryData,
  deleteDownloadHistoryItem,
  deleteTelemetryEventById,
  deleteTelemetryEventsByIds,
  getAdminActivity,
  getAdminErrors,
  getAdminOverview,
  getAdminSummary,
  runAutoRetentionCleanup,
} from "@/lib/analytics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  if (!isRequestAdminAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const sp = req.nextUrl.searchParams;
    const view = sp.get("view") || "overview";
    const days = Number(sp.get("days") || 30);
    const page = Number(sp.get("page") || 1);
    const pageSize = Number(sp.get("pageSize") || 20);

    if (view === "summary") {
      const summary = await getAdminSummary();
      return NextResponse.json(summary, {
        headers: { "Cache-Control": "no-store" },
      });
    }

    if (view === "activity") {
      const activity = await getAdminActivity({
        days,
        section: sp.get("section") === "downloads" ? "downloads" : "stream",
        groupMode: sp.get("groupMode") === "raw" ? "raw" : "sessions",
        type: sp.get("type") || "all",
        status: sp.get("status") || "all",
        platform: sp.get("platform") || "all",
        search: sp.get("q") || "",
        page,
        pageSize,
      });
      return NextResponse.json(activity, {
        headers: { "Cache-Control": "no-store" },
      });
    }

    if (view === "errors") {
      const errors = await getAdminErrors({
        days,
        platform: sp.get("platform") || "all",
        stage: sp.get("stage") || "all",
        search: sp.get("q") || "",
        page,
        pageSize,
      });
      return NextResponse.json(errors, {
        headers: { "Cache-Control": "no-store" },
      });
    }

    const overview = await getAdminOverview(days);
    return NextResponse.json(overview, {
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

    const downloadId = sp.get("downloadId") || sp.get("id");
    if (downloadId) {
      await deleteDownloadHistoryItem(downloadId);
      return NextResponse.json({ ok: true });
    }

    const eventIdsRaw = sp.get("eventIds");
    if (eventIdsRaw) {
      const ids = eventIdsRaw
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      await deleteTelemetryEventsByIds(ids);
      return NextResponse.json({ ok: true });
    }

    const eventId = sp.get("eventId");
    if (eventId) {
      await deleteTelemetryEventById(eventId);
      return NextResponse.json({ ok: true });
    }

    const rawScope = sp.get("scope");
    if (rawScope === "retention90d") {
      const sweep = await runAutoRetentionCleanup(true);
      return NextResponse.json({ ok: true, ...sweep });
    }

    const scope =
      rawScope === "events" ||
      rawScope === "downloads" ||
      rawScope === "errors"
        ? rawScope
        : "all";
    await clearAllTelemetryData(scope);
    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to delete analytics data.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
