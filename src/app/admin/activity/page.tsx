"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  FileDown,
  Film,
  Globe,
  Headphones,
  Layers,
  List,
  Loader2,
  Search,
  Stethoscope,
  Trash2,
} from "lucide-react";
import {
  PLATFORMS,
  PlatformId,
  formatBytes,
  formatDuration,
} from "@/lib/platforms";
import type {
  AdminActivityPayload,
  CleanActivityItem,
  CleanDownloadItem,
  UserActivitySession,
} from "@/lib/analytics";
import { PlatformIcon } from "@/components/PlatformIcons";
import {
  AdminPagination,
  CopyIpBadge,
  formatRelativeTime,
  formatShortDateTime,
  useAdminContext,
} from "@/components/admin/AdminContext";

const PAGE_SIZE = 20;

type ActiveTabMode = "sessions" | "raw" | "downloads";

interface DownloadTarget {
  id: string;
  url: string;
  title?: string;
  mode?: "video" | "audio";
  formatSelector?: string;
  ext?: string;
  audioQualityArg?: string;
  qualityLabel?: string;
}

export default function AdminActivityPage() {
  const { days, syncTick, markSynced, triggerSync } = useAdminContext();

  const [tabMode, setTabMode] = useState<ActiveTabMode>("sessions");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [platformFilter, setPlatformFilter] = useState<string>("all");
  const [search, setSearch] = useState<string>("");
  const [debouncedSearch, setDebouncedSearch] = useState<string>("");
  const [page, setPage] = useState<number>(1);

  const [expandedSessions, setExpandedSessions] = useState<
    Record<string, boolean>
  >({});

  const [data, setData] = useState<AdminActivityPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [downloadBanner, setDownloadBanner] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  const section = tabMode === "downloads" ? "downloads" : "stream";
  const groupMode = tabMode === "raw" ? "raw" : "sessions";

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 220);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    let active = true;
    const qs = new URLSearchParams({
      view: "activity",
      days: String(days),
      section,
      groupMode,
      type: typeFilter,
      status: statusFilter,
      platform: platformFilter,
      q: debouncedSearch,
      page: String(page),
      pageSize: String(PAGE_SIZE),
    });

    fetch(`/api/admin/analytics?${qs.toString()}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error("Failed to load activity.");
        return (await res.json()) as AdminActivityPayload;
      })
      .then((json) => {
        if (!active) return;
        setData(json);
        if (json.page !== page) {
          setPage(json.page);
        }
        markSynced();
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [
    days,
    section,
    groupMode,
    typeFilter,
    statusFilter,
    platformFilter,
    debouncedSearch,
    page,
    syncTick,
    markSynced,
  ]);

  const toggleSessionExpand = (sessionId: string) => {
    setExpandedSessions((prev) => ({
      ...prev,
      [sessionId]: !prev[sessionId],
    }));
  };

  const handleDeleteEvent = async (eventId: string) => {
    await fetch(`/api/admin/analytics?eventId=${encodeURIComponent(eventId)}`, {
      method: "DELETE",
    }).catch(() => {});
    triggerSync();
  };

  const handleDeleteSession = async (session: UserActivitySession) => {
    const ids = session.steps.map((s) => s.id).join(",");
    if (!ids) return;
    await fetch(`/api/admin/analytics?eventIds=${encodeURIComponent(ids)}`, {
      method: "DELETE",
    }).catch(() => {});
    triggerSync();
  };

  const handleDeleteDownload = async (downloadId: string) => {
    await fetch(
      `/api/admin/analytics?downloadId=${encodeURIComponent(downloadId)}`,
      { method: "DELETE" }
    ).catch(() => {});
    triggerSync();
  };

  const handleDirectDownload = async (
    target: DownloadTarget,
    overrideMode?: "video" | "audio"
  ) => {
    const targetMode = overrideMode || target.mode || "video";
    const key = `${target.id}:${targetMode}`;
    if (downloadingKey) return;

    setDownloadingKey(key);
    setDownloadBanner(null);

    try {
      const useStoredFormat =
        !overrideMode || overrideMode === (target.mode || "video");
      const res = await fetch("/api/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: target.url,
          mode: targetMode,
          formatSelector: useStoredFormat ? target.formatSelector : undefined,
          ext: useStoredFormat
            ? target.ext || (targetMode === "audio" ? "mp3" : "mp4")
            : targetMode === "audio"
            ? "mp3"
            : "mp4",
          audioQualityArg:
            targetMode === "audio" ? target.audioQualityArg || "0" : undefined,
          title: target.title || "toolix-media",
          qualityLabel: useStoredFormat
            ? target.qualityLabel
            : targetMode === "audio"
            ? "MP3 320k"
            : "HD MP4",
          adminDownload: true,
        }),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson?.error || `Download failed (${res.status})`);
      }

      const disposition = res.headers.get("Content-Disposition") || "";
      let filename = `${(target.title || "toolix-media").slice(0, 60)}.${
        targetMode === "audio" ? "mp3" : "mp4"
      }`;
      const utf8Match = disposition.match(/filename\*=UTF-8''([^;]+)/i);
      const asciiMatch = disposition.match(/filename="([^"]+)"/i);
      if (utf8Match?.[1]) {
        try {
          filename = decodeURIComponent(utf8Match[1]);
        } catch {
          // keep fallback
        }
      } else if (asciiMatch?.[1]) {
        filename = asciiMatch[1];
      }

      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(blobUrl);

      setDownloadBanner({
        ok: true,
        text: `Downloaded "${filename}" (${formatBytes(blob.size)})`,
      });
    } catch (err: unknown) {
      setDownloadBanner({
        ok: false,
        text:
          err instanceof Error
            ? err.message
            : "Failed to download media from source.",
      });
    } finally {
      setDownloadingKey(null);
    }
  };

  const handleExportCsv = () => {
    if (!data) return;
    const esc = (v: unknown) => {
      const s = String(v ?? "");
      return s.includes(",") || s.includes('"') || s.includes("\n")
        ? `"${s.replace(/"/g, '""')}"`
        : s;
    };

    if (tabMode === "downloads") {
      const headers = [
        "Timestamp",
        "Platform",
        "Mode",
        "Quality",
        "Format",
        "SizeBytes",
        "Title",
        "URL",
        "IPv4",
        "IPv6",
        "Country",
        "City",
        "Device",
        "Browser",
        "OS",
      ];
      const rows = data.downloads.map((d) =>
        [
          new Date(d.timestamp).toISOString(),
          d.platformId,
          d.mode,
          d.qualityLabel,
          d.ext,
          d.filesize,
          d.title,
          d.url,
          d.ipv4 || d.ip,
          d.ipv6 || "",
          d.country,
          d.city || "",
          d.device,
          d.browser,
          d.os,
        ]
          .map(esc)
          .join(",")
      );
      const blob = new Blob([[headers.join(","), ...rows].join("\n")], {
        type: "text/csv;charset=utf-8;",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `toolix-downloads-page${page}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      return;
    }

    const sourceEvents =
      tabMode === "sessions"
        ? data.sessions.flatMap((s) => s.steps)
        : data.events;

    const headers = [
      "Timestamp",
      "Type",
      "Status",
      "IPv4",
      "IPv6",
      "Country",
      "City",
      "Timezone",
      "Device",
      "Browser",
      "OS",
      "Screen",
      "Platform",
      "TitleOrPath",
      "Referrer",
      "URL",
      "Quality",
      "SizeBytes",
      "LatencyMs",
      "Error",
    ];
    const rows = sourceEvents.map((e) =>
      [
        new Date(e.timestamp).toISOString(),
        e.type,
        e.status,
        e.ipv4 || e.ip,
        e.ipv6 || "",
        e.country,
        e.city || "",
        e.timezone || "",
        e.device,
        e.browser,
        e.os,
        e.screen || "",
        e.platformId || "",
        e.title || e.path || "",
        e.referrerUrl || e.referrer || "",
        e.url || "",
        e.qualityLabel || "",
        e.filesize || "",
        e.durationMs || "",
        e.errorMessage || "",
      ]
        .map(esc)
        .join(",")
    );
    const blob = new Blob([[headers.join(","), ...rows].join("\n")], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `toolix-activity-page${page}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Clean horizontal Journey & Status renderer (no vertical badge stacking!)
  const renderSessionJourneyCell = (
    session: UserActivitySession,
    isExpanded: boolean
  ) => {
    const stepsTrail: Array<{
      key: string;
      label: string;
      count: number;
      failed?: boolean;
    }> = [];

    if (session.counts.visits > 0) {
      stepsTrail.push({
        key: "visit",
        label: "Visit",
        count: session.counts.visits,
      });
    }
    if (session.counts.extracts > 0) {
      const extErr = session.steps.some(
        (s) => s.type === "extract" && s.status === "error"
      );
      stepsTrail.push({
        key: "extract",
        label: "Extract",
        count: session.counts.extracts,
        failed: extErr,
      });
    }
    if (session.counts.downloads > 0) {
      const dlErr = session.steps.some(
        (s) => s.type === "download" && s.status === "error"
      );
      stepsTrail.push({
        key: "download",
        label: "Download",
        count: session.counts.downloads,
        failed: dlErr,
      });
    }

    const primaryStatus = session.hasError
      ? {
          text:
            session.counts.errors > 1
              ? `Error · ${session.counts.errors} failed`
              : "Error · Failed",
          cls: "border-rose-500/35 bg-rose-500/15 text-rose-200",
          icon: <AlertCircle className="h-3 w-3 shrink-0 text-rose-400" />,
        }
      : session.counts.downloads > 0
      ? {
          text: "Downloaded",
          cls: "border-emerald-500/30 bg-emerald-500/12 text-emerald-200",
          icon: <CheckCircle2 className="h-3 w-3 shrink-0 text-emerald-400" />,
        }
      : session.counts.extracts > 0
      ? {
          text: "Extracted",
          cls: "border-sky-500/30 bg-sky-500/12 text-sky-200",
          icon: <CheckCircle2 className="h-3 w-3 shrink-0 text-sky-400" />,
        }
      : {
          text: "Visited",
          cls: "border-white/10 bg-white/[0.04] text-slate-300",
          icon: <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />,
        };

    return (
      <div className="space-y-1.5">
        {/* Line 1: Crisp Status Pill + Expand Logs Toggle */}
        <div className="flex items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${primaryStatus.cls}`}
          >
            {primaryStatus.icon}
            {primaryStatus.text}
          </span>

          {session.steps.length > 1 && (
            <button
              type="button"
              onClick={() => toggleSessionExpand(session.sessionId)}
              title="Expand individual user actions"
              className={`inline-flex items-center gap-0.5 whitespace-nowrap rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium transition ${
                isExpanded
                  ? "border-indigo-500/40 bg-indigo-500/20 text-indigo-200"
                  : "border-white/[0.08] bg-white/[0.03] text-slate-400 hover:border-white/20 hover:text-white"
              }`}
            >
              {isExpanded ? (
                <ChevronDown className="h-3 w-3" />
              ) : (
                <ChevronRight className="h-3 w-3" />
              )}
              {session.steps.length} steps
            </button>
          )}
        </div>

        {/* Line 2: Clean Horizontal Step Breadcrumb (Visit -> Extract -> Download) */}
        <div className="flex items-center gap-1 text-[11px]">
          {stepsTrail.map((st, idx) => (
            <React.Fragment key={st.key}>
              {idx > 0 && (
                <ArrowRight className="h-2.5 w-2.5 shrink-0 text-slate-600" />
              )}
              <span
                className={`whitespace-nowrap font-medium ${
                  st.failed
                    ? "text-rose-300"
                    : st.key === "download"
                    ? "text-emerald-300"
                    : st.key === "extract"
                    ? "text-sky-300"
                    : "text-slate-400"
                }`}
              >
                {st.label}
                {st.count > 1 ? (
                  <span className="ml-0.5 font-mono text-[10px] opacity-80">
                    ×{st.count}
                  </span>
                ) : null}
              </span>
            </React.Fragment>
          ))}
        </div>
      </div>
    );
  };

  // Clean single-line Event & Status pill for Raw Logs & Expanded Sub-rows
  const renderSingleEventStatus = (ev: CleanActivityItem) => {
    const isErr = ev.status === "error";
    const typeLabel =
      ev.type === "download"
        ? "Download"
        : ev.type === "extract"
        ? "Extract"
        : "Visit";

    const typeTone =
      ev.type === "download"
        ? "text-indigo-300"
        : ev.type === "extract"
        ? "text-sky-300"
        : "text-slate-300";

    return (
      <div className="flex items-center gap-2 whitespace-nowrap">
        <span className={`text-xs font-semibold ${typeTone}`}>{typeLabel}</span>
        {isErr ? (
          <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/35 bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold text-rose-200">
            <AlertCircle className="h-2.5 w-2.5 text-rose-400" />
            Error
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            OK
          </span>
        )}
      </div>
    );
  };

  const renderVisitDetails = (item: {
    path?: string;
    referrer?: string;
    referrerUrl?: string;
    timezone?: string;
    screen?: string;
    language?: string;
    network?: string;
  }) => {
    const route = item.path || "/";
    const routeTitle = route === "/" ? "Home (/)" : route;
    const refHost = item.referrer || "Direct";
    const isExternalRef = refHost !== "Direct";

    const envMeta = [
      item.timezone,
      item.screen,
      item.language,
      item.network,
    ].filter(Boolean);

    return (
      <div className="min-w-0 space-y-0.5">
        <div className="flex items-center gap-1.5 truncate text-xs">
          <Globe className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <span className="font-medium text-slate-200">{routeTitle}</span>
          <span className="text-slate-600">·</span>
          {isExternalRef && item.referrerUrl ? (
            <a
              href={item.referrerUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 truncate text-indigo-300 hover:underline"
              title={item.referrerUrl}
            >
              via {refHost}
              <ExternalLink className="h-3 w-3 shrink-0" />
            </a>
          ) : (
            <span className="truncate text-slate-400">
              {isExternalRef ? `via ${refHost}` : "Direct traffic"}
            </span>
          )}
        </div>

        <p className="truncate font-mono text-[11px] text-slate-500">
          {envMeta.length > 0
            ? envMeta.join(" · ")
            : "Session initialized"}
        </p>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Compact Single-Row Command Toolbar (No multi-line clutter) */}
      <div className="flex flex-col gap-3 rounded-xl border border-white/[0.08] bg-[#0c0e16] p-3 lg:flex-row lg:items-center lg:justify-between">
        {/* Unified 3-Mode Segmented Control */}
        <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-white/[0.07] bg-[#08090e] p-1 text-xs font-medium">
          <button
            type="button"
            onClick={() => {
              setTabMode("sessions");
              setPage(1);
            }}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition ${
              tabMode === "sessions"
                ? "bg-indigo-600 text-white shadow-xs"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>User Journeys</span>
            <span className="rounded bg-black/25 px-1.5 py-0.2 font-mono text-[10px]">
              {data?.totalSessions ?? 0}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setTabMode("raw");
              setPage(1);
            }}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition ${
              tabMode === "raw"
                ? "bg-indigo-600 text-white shadow-xs"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <List className="h-3.5 w-3.5" />
            <span>Raw Logs</span>
            <span className="rounded bg-black/25 px-1.5 py-0.2 font-mono text-[10px]">
              {data?.totalEvents ?? 0}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setTabMode("downloads");
              setPage(1);
            }}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition ${
              tabMode === "downloads"
                ? "bg-indigo-600 text-white shadow-xs"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download Vault</span>
            <span className="rounded bg-black/25 px-1.5 py-0.2 font-mono text-[10px]">
              {data?.totalDownloads ?? 0}
            </span>
          </button>
        </div>

        {/* Right: Search + Filters + CSV */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1 sm:w-56 sm:flex-initial">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search IP, city, URL, title..."
              className="w-full rounded-lg border border-white/[0.08] bg-[#08090e] py-1.5 pl-8 pr-3 text-xs text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          {tabMode !== "downloads" && (
            <>
              <select
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value);
                  setPage(1);
                }}
                className="rounded-lg border border-white/[0.08] bg-[#08090e] px-2.5 py-1.5 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
              >
                <option value="all">All Actions</option>
                <option value="visit">Visits</option>
                <option value="extract">Extractions</option>
                <option value="download">Downloads</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="rounded-lg border border-white/[0.08] bg-[#08090e] px-2.5 py-1.5 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
              >
                <option value="all">All Status</option>
                <option value="success">Success</option>
                <option value="error">
                  Errors ({data?.totalErrorEvents ?? 0})
                </option>
              </select>
            </>
          )}

          <select
            value={platformFilter}
            onChange={(e) => {
              setPlatformFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-white/[0.08] bg-[#08090e] px-2.5 py-1.5 text-xs text-slate-200 focus:border-indigo-500 focus:outline-none"
          >
            <option value="all">All Platforms</option>
            <option value="youtube">YouTube</option>
            <option value="facebook">Facebook</option>
            <option value="instagram">Instagram</option>
            <option value="tiktok">TikTok</option>
            <option value="twitter">X / Twitter</option>
          </select>

          <button
            type="button"
            onClick={handleExportCsv}
            title="Export current view as CSV"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#08090e] px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-white/20 hover:text-white"
          >
            <FileDown className="h-3.5 w-3.5 text-indigo-400" />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {/* Download Feedback Banner */}
      {downloadBanner && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs ${
            downloadBanner.ok
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
              : "border-rose-500/30 bg-rose-500/10 text-rose-200"
          }`}
        >
          <span>{downloadBanner.text}</span>
          <button
            type="button"
            onClick={() => setDownloadBanner(null)}
            className="ml-4 text-slate-400 hover:text-white"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Zero-Horizontal-Scroll Table */}
      {loading && !data ? (
        <div className="flex h-64 items-center justify-center rounded-xl border border-white/[0.08] bg-[#0c0e16] text-sm text-slate-400">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-indigo-400" />
          Loading activity stream...
        </div>
      ) : tabMode === "sessions" ? (
        /* 1. GROUPED USER JOURNEYS VIEW (Zero horizontal scroll on desktop) */
        <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#0c0e16]">
          {(data?.sessions.length ?? 0) === 0 ? (
            <div className="py-16 text-center text-xs text-slate-500">
              No user journeys match your current filter.
            </div>
          ) : (
            <div className="overflow-x-auto lg:overflow-x-visible">
              <table className="w-full text-left text-xs lg:table-fixed">
                <thead>
                  <tr className="border-b border-white/[0.08] bg-[#090b12] text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    <th className="w-[125px] px-4 py-3">Time</th>
                    <th className="w-[235px] px-3 py-3">Journey &amp; Status</th>
                    <th className="w-[235px] px-3 py-3">Visitor &amp; IP</th>
                    <th className="px-3 py-3">Media / Activity Details</th>
                    <th className="w-[144px] px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {data?.sessions.map((session) => {
                    const isExpanded = Boolean(
                      expandedSessions[session.sessionId]
                    );
                    const media = session.primaryMedia;
                    const pCfg = media?.platformId
                      ? PLATFORMS[media.platformId] || PLATFORMS.universal
                      : null;

                    const dlVideoBusy =
                      downloadingKey === `${session.sessionId}:video`;
                    const dlAudioBusy =
                      downloadingKey === `${session.sessionId}:audio`;

                    return (
                      <React.Fragment key={session.sessionId}>
                        <tr
                          className={`transition hover:bg-white/[0.02] ${
                            session.hasError ? "bg-rose-950/[0.09]" : ""
                          }`}
                        >
                          {/* 1. Time */}
                          <td className="px-4 py-3 align-top">
                            <p className="font-medium text-slate-200">
                              {formatRelativeTime(session.latestAt)}
                            </p>
                            <p className="mt-0.5 font-mono text-[10px] text-slate-500">
                              {formatShortDateTime(session.latestAt)}
                            </p>
                          </td>

                          {/* 2. Redesigned Journey & Status */}
                          <td className="px-3 py-3 align-top">
                            {renderSessionJourneyCell(session, isExpanded)}
                          </td>

                          {/* 3. Visitor & Dual-Stack IP */}
                          <td className="px-3 py-3 align-top">
                            <CopyIpBadge
                              ip={session.ip}
                              ipv4={session.ipv4}
                              ipv6={session.ipv6}
                            />
                            <p className="mt-1 truncate text-[11px] text-slate-400">
                              <span className="font-medium text-slate-300">
                                {session.city ? `${session.city}, ` : ""}
                                {session.country}
                              </span>{" "}
                              · {session.device} · {session.browser}
                            </p>
                          </td>

                          {/* 4. Media / Visit Details + Inline Metrics */}
                          <td className="min-w-0 px-3 py-3 align-top">
                            {media ? (
                              <div className="min-w-0 space-y-1">
                                <div className="flex items-center gap-2">
                                  {pCfg && (
                                    <span
                                      style={{ color: pCfg.color }}
                                      className="shrink-0"
                                    >
                                      <PlatformIcon
                                        platform={pCfg.id}
                                        className="h-3.5 w-3.5"
                                      />
                                    </span>
                                  )}
                                  <a
                                    href={media.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="truncate font-medium text-slate-100 hover:text-indigo-300"
                                    title={media.title || media.url}
                                  >
                                    {media.title || media.url}
                                  </a>
                                  <ExternalLink className="h-3 w-3 shrink-0 text-slate-500" />

                                  {/* Inline Format, Quality & Size Pills */}
                                  {(media.ext || media.qualityLabel) && (
                                    <span className="shrink-0 rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                                      {media.ext &&
                                      !media.qualityLabel
                                        ?.toUpperCase()
                                        .includes(media.ext.toUpperCase())
                                        ? `${media.ext.toUpperCase()}${
                                            media.qualityLabel
                                              ? ` · ${media.qualityLabel}`
                                              : ""
                                          }`
                                        : media.qualityLabel}
                                    </span>
                                  )}
                                  {media.filesize ? (
                                    <span className="shrink-0 font-mono text-[10px] text-emerald-300">
                                      {formatBytes(media.filesize)}
                                    </span>
                                  ) : null}
                                  {typeof media.durationMs === "number" ? (
                                    <span className="hidden shrink-0 items-center gap-0.5 font-mono text-[10px] text-slate-500 xl:inline-flex">
                                      <Clock className="h-2.5 w-2.5" />
                                      {(media.durationMs / 1000).toFixed(1)}s
                                    </span>
                                  ) : null}
                                </div>

                                {session.hasError && session.latestError ? (
                                  <div className="flex items-center justify-between gap-2 rounded-md border border-rose-500/20 bg-rose-950/30 px-2.5 py-1">
                                    <span className="truncate font-mono text-[11px] text-rose-300">
                                      {session.latestError}
                                    </span>
                                    <Link
                                      href={`/admin/errors?q=${encodeURIComponent(
                                        media.url
                                      )}`}
                                      className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-indigo-300 hover:text-indigo-200 hover:underline"
                                    >
                                      <Stethoscope className="h-3 w-3" />
                                      Debug
                                    </Link>
                                  </div>
                                ) : (
                                  <p className="truncate font-mono text-[11px] text-slate-500">
                                    {media.url}
                                  </p>
                                )}
                              </div>
                            ) : (
                              renderVisitDetails({
                                path: session.entryPath,
                                referrer: session.referrer,
                                referrerUrl: session.referrerUrl,
                                timezone: session.timezone,
                                screen: session.screen,
                                language: session.language,
                                network: session.network,
                              })
                            )}
                          </td>

                          {/* 5. Always-Visible Right Actions */}
                          <td className="px-4 py-3 text-right align-top">
                            <div className="inline-flex items-center justify-end gap-1">
                              {media?.url && (
                                <>
                                  <button
                                    type="button"
                                    disabled={Boolean(downloadingKey)}
                                    onClick={() =>
                                      handleDirectDownload(
                                        {
                                          id: session.sessionId,
                                          url: media.url,
                                          title: media.title,
                                          mode: media.mode || "video",
                                          formatSelector: media.formatSelector,
                                          ext: media.ext,
                                          audioQualityArg: media.audioQualityArg,
                                          qualityLabel: media.qualityLabel,
                                        },
                                        "video"
                                      )
                                    }
                                    title="Download Video (MP4)"
                                    className="inline-flex items-center gap-1 rounded-md border border-indigo-500/30 bg-indigo-500/15 px-2 py-1 text-[11px] font-semibold text-indigo-200 transition hover:border-indigo-400/50 hover:bg-indigo-500/25 hover:text-white disabled:opacity-50"
                                  >
                                    {dlVideoBusy ? (
                                      <Loader2 className="h-3 w-3 animate-spin" />
                                    ) : (
                                      <Download className="h-3 w-3" />
                                    )}
                                    MP4
                                  </button>

                                  <button
                                    type="button"
                                    disabled={Boolean(downloadingKey)}
                                    onClick={() =>
                                      handleDirectDownload(
                                        {
                                          id: session.sessionId,
                                          url: media.url,
                                          title: media.title,
                                          mode: "audio",
                                          ext: "mp3",
                                        },
                                        "audio"
                                      )
                                    }
                                    title="Download Audio (MP3)"
                                    className="rounded-md border border-white/[0.08] bg-white/[0.03] p-1.5 text-slate-300 transition hover:border-white/20 hover:text-white disabled:opacity-50"
                                  >
                                    {dlAudioBusy ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                      <Headphones className="h-3.5 w-3.5" />
                                    )}
                                  </button>
                                </>
                              )}

                              <button
                                type="button"
                                onClick={() => handleDeleteSession(session)}
                                title="Delete session logs"
                                className="rounded-md p-1.5 text-slate-500 transition hover:bg-rose-500/10 hover:text-rose-400"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>

                        {/* Expanded Sub-Steps */}
                        {isExpanded &&
                          session.steps.map((step) => {
                            const stepDlBusy =
                              downloadingKey === `${step.id}:video` ||
                              downloadingKey === `${step.id}:audio`;
                            return (
                              <tr
                                key={step.id}
                                className="bg-[#080a11] text-[11px] text-slate-300"
                              >
                                <td className="py-2 pl-7 pr-3 font-mono text-[10px] text-slate-500">
                                  ↳{" "}
                                  {new Date(step.timestamp).toLocaleTimeString(
                                    [],
                                    {
                                      hour: "2-digit",
                                      minute: "2-digit",
                                      second: "2-digit",
                                    }
                                  )}
                                </td>
                                <td className="px-3 py-2">
                                  {renderSingleEventStatus(step)}
                                </td>
                                <td className="truncate px-3 py-2 font-mono text-[10px] text-slate-500">
                                  {step.qualityLabel || step.path || "/"}
                                  {typeof step.durationMs === "number"
                                    ? ` · ${(step.durationMs / 1000).toFixed(
                                        1
                                      )}s`
                                    : ""}
                                </td>
                                <td className="min-w-0 truncate px-3 py-2">
                                  {step.status === "error" ? (
                                    <span className="font-mono text-rose-300">
                                      {step.errorDetails?.rawError ||
                                        step.errorMessage ||
                                        "Action failed"}
                                    </span>
                                  ) : step.url ? (
                                    <span className="truncate text-slate-300">
                                      {step.title || step.url}
                                    </span>
                                  ) : (
                                    <span className="text-slate-400">
                                      Visited {step.path || "/"}{" "}
                                      {step.referrer
                                        ? `(${step.referrer})`
                                        : "(Direct)"}
                                    </span>
                                  )}
                                </td>
                                <td className="px-4 py-2 text-right">
                                  <div className="inline-flex items-center justify-end gap-1">
                                    {step.url && (
                                      <button
                                        type="button"
                                        disabled={Boolean(downloadingKey)}
                                        onClick={() =>
                                          handleDirectDownload({
                                            id: step.id,
                                            url: step.url!,
                                            title: step.title,
                                            mode: step.mode || "video",
                                            formatSelector: step.formatSelector,
                                            ext: step.ext,
                                            audioQualityArg:
                                              step.audioQualityArg,
                                            qualityLabel: step.qualityLabel,
                                          })
                                        }
                                        title="Download this media"
                                        className="rounded border border-indigo-500/30 bg-indigo-500/10 p-1 text-indigo-300 hover:bg-indigo-500/20 hover:text-white"
                                      >
                                        {stepDlBusy ? (
                                          <Loader2 className="h-3 w-3 animate-spin" />
                                        ) : (
                                          <Download className="h-3 w-3" />
                                        )}
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteEvent(step.id)}
                                      title="Delete single event"
                                      className="rounded p-1 text-slate-500 hover:bg-rose-500/10 hover:text-rose-400"
                                    >
                                      <Trash2 className="h-3 w-3" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : tabMode === "raw" ? (
        /* 2. FLAT RAW LOGS VIEW (Same crisp 5-column zero-scroll layout) */
        <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#0c0e16]">
          {(data?.events.length ?? 0) === 0 ? (
            <div className="py-16 text-center text-xs text-slate-500">
              No telemetry events match your current filter.
            </div>
          ) : (
            <div className="overflow-x-auto lg:overflow-x-visible">
              <table className="w-full text-left text-xs lg:table-fixed">
                <thead>
                  <tr className="border-b border-white/[0.08] bg-[#090b12] text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    <th className="w-[125px] px-4 py-3">Time</th>
                    <th className="w-[180px] px-3 py-3">Action &amp; Status</th>
                    <th className="w-[235px] px-3 py-3">Visitor &amp; IP</th>
                    <th className="px-3 py-3">Target / Details</th>
                    <th className="w-[144px] px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {data?.events.map((ev) => {
                    const pCfg = ev.platformId
                      ? PLATFORMS[ev.platformId] || PLATFORMS.universal
                      : null;
                    const isErr = ev.status === "error";
                    const dlVideoBusy = downloadingKey === `${ev.id}:video`;
                    const dlAudioBusy = downloadingKey === `${ev.id}:audio`;

                    return (
                      <tr
                        key={ev.id}
                        className={`transition hover:bg-white/[0.02] ${
                          isErr ? "bg-rose-950/[0.09]" : ""
                        }`}
                      >
                        <td className="px-4 py-3 align-top">
                          <p className="font-medium text-slate-200">
                            {formatRelativeTime(ev.timestamp)}
                          </p>
                          <p className="mt-0.5 font-mono text-[10px] text-slate-500">
                            {formatShortDateTime(ev.timestamp)}
                          </p>
                        </td>

                        <td className="px-3 py-3 align-top">
                          {renderSingleEventStatus(ev)}
                          {typeof ev.durationMs === "number" && (
                            <p className="mt-1 font-mono text-[10px] text-slate-500">
                              {(ev.durationMs / 1000).toFixed(2)}s
                            </p>
                          )}
                        </td>

                        <td className="px-3 py-3 align-top">
                          <CopyIpBadge
                            ip={ev.ip}
                            ipv4={ev.ipv4}
                            ipv6={ev.ipv6}
                          />
                          <p className="mt-1 truncate text-[11px] text-slate-400">
                            <span className="font-medium text-slate-300">
                              {ev.city ? `${ev.city}, ` : ""}
                              {ev.country}
                            </span>{" "}
                            · {ev.device} · {ev.browser}
                          </p>
                        </td>

                        <td className="min-w-0 px-3 py-3 align-top">
                          {ev.type === "visit" ? (
                            renderVisitDetails(ev)
                          ) : (
                            <div className="min-w-0 space-y-1">
                              <div className="flex items-center gap-2">
                                {pCfg && (
                                  <span
                                    style={{ color: pCfg.color }}
                                    className="shrink-0"
                                  >
                                    <PlatformIcon
                                      platform={pCfg.id}
                                      className="h-3.5 w-3.5"
                                    />
                                  </span>
                                )}
                                <a
                                  href={ev.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="truncate font-medium text-slate-200 hover:text-indigo-300"
                                >
                                  {ev.title || ev.url}
                                </a>
                                {ev.qualityLabel && (
                                  <span className="shrink-0 rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
                                    {ev.qualityLabel}
                                  </span>
                                )}
                                {ev.filesize ? (
                                  <span className="shrink-0 font-mono text-[10px] text-emerald-300">
                                    {formatBytes(ev.filesize)}
                                  </span>
                                ) : null}
                              </div>

                              {isErr &&
                              (ev.errorDetails?.rawError || ev.errorMessage) ? (
                                <p className="truncate rounded border border-rose-500/20 bg-rose-950/30 px-2 py-1 font-mono text-[11px] text-rose-300">
                                  {ev.errorDetails?.rawError || ev.errorMessage}
                                </p>
                              ) : (
                                ev.url && (
                                  <p className="truncate font-mono text-[11px] text-slate-500">
                                    {ev.url}
                                  </p>
                                )
                              )}
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3 text-right align-top">
                          <div className="inline-flex items-center justify-end gap-1">
                            {ev.url && (
                              <>
                                <button
                                  type="button"
                                  disabled={Boolean(downloadingKey)}
                                  onClick={() =>
                                    handleDirectDownload(
                                      {
                                        id: ev.id,
                                        url: ev.url!,
                                        title: ev.title,
                                        mode: ev.mode || "video",
                                        formatSelector: ev.formatSelector,
                                        ext: ev.ext,
                                        audioQualityArg: ev.audioQualityArg,
                                        qualityLabel: ev.qualityLabel,
                                      },
                                      "video"
                                    )
                                  }
                                  title="Download MP4"
                                  className="inline-flex items-center gap-1 rounded-md border border-indigo-500/30 bg-indigo-500/15 px-2 py-1 text-[11px] font-semibold text-indigo-200 transition hover:bg-indigo-500/25 hover:text-white disabled:opacity-50"
                                >
                                  {dlVideoBusy ? (
                                    <Loader2 className="h-3 w-3 animate-spin" />
                                  ) : (
                                    <Download className="h-3 w-3" />
                                  )}
                                  MP4
                                </button>

                                <button
                                  type="button"
                                  disabled={Boolean(downloadingKey)}
                                  onClick={() =>
                                    handleDirectDownload(
                                      {
                                        id: ev.id,
                                        url: ev.url!,
                                        title: ev.title,
                                        mode: "audio",
                                        ext: "mp3",
                                      },
                                      "audio"
                                    )
                                  }
                                  title="Download MP3"
                                  className="rounded-md border border-white/[0.08] bg-white/[0.03] p-1.5 text-slate-300 transition hover:border-white/20 hover:text-white disabled:opacity-50"
                                >
                                  {dlAudioBusy ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <Headphones className="h-3.5 w-3.5" />
                                  )}
                                </button>
                              </>
                            )}

                            <button
                              type="button"
                              onClick={() => handleDeleteEvent(ev.id)}
                              title="Delete event"
                              className="rounded-md p-1.5 text-slate-500 transition hover:bg-rose-500/10 hover:text-rose-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        /* 3. SAVED DOWNLOAD VAULT VIEW */
        <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#0c0e16]">
          {(data?.downloads.length ?? 0) === 0 ? (
            <div className="py-16 text-center text-xs text-slate-500">
              No completed downloads recorded in `download_history` yet.
            </div>
          ) : (
            <div className="overflow-x-auto lg:overflow-x-visible">
              <table className="w-full text-left text-xs lg:table-fixed">
                <thead>
                  <tr className="border-b border-white/[0.08] bg-[#090b12] text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-3">Media</th>
                    <th className="w-[155px] px-3 py-3">Format &amp; Size</th>
                    <th className="w-[235px] px-3 py-3">Visitor &amp; IP</th>
                    <th className="w-[130px] px-3 py-3">Saved</th>
                    <th className="w-[150px] px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {data?.downloads.map((dl: CleanDownloadItem) => {
                    const p = PLATFORMS[dl.platformId] || PLATFORMS.universal;
                    const primaryBusy =
                      downloadingKey === `${dl.id}:${dl.mode}`;
                    const mp3Busy = downloadingKey === `${dl.id}:audio`;

                    return (
                      <tr
                        key={dl.id}
                        className="transition hover:bg-white/[0.02]"
                      >
                        <td className="min-w-0 px-4 py-3">
                          <div className="flex min-w-0 items-center gap-3">
                            {dl.thumbnail ? (
                              <img
                                src={dl.thumbnail}
                                alt=""
                                className="h-10 w-15 shrink-0 rounded-md border border-white/10 bg-slate-900 object-cover"
                                loading="lazy"
                                referrerPolicy="no-referrer"
                              />
                            ) : (
                              <div className="flex h-10 w-15 shrink-0 items-center justify-center rounded-md border border-white/10 bg-slate-900">
                                {dl.mode === "audio" ? (
                                  <Headphones className="h-4 w-4 text-slate-500" />
                                ) : (
                                  <Film className="h-4 w-4 text-slate-500" />
                                )}
                              </div>
                            )}
                            <div className="min-w-0">
                              <a
                                href={dl.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="block truncate font-medium text-white hover:text-indigo-300"
                              >
                                {dl.title}
                              </a>
                              <div className="mt-0.5 flex items-center gap-2 truncate text-[11px] text-slate-500">
                                <span
                                  style={{ color: p.color }}
                                  className="inline-flex shrink-0 items-center gap-1 font-medium"
                                >
                                  <PlatformIcon
                                    platform={p.id}
                                    className="h-3 w-3"
                                  />
                                  {p.shortName}
                                </span>
                                {dl.uploader && (
                                  <span className="truncate">
                                    · {dl.uploader}
                                  </span>
                                )}
                                {dl.mediaDuration && (
                                  <span className="shrink-0 font-mono">
                                    · {formatDuration(dl.mediaDuration)}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="px-3 py-3">
                          <span className="inline-flex items-center rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[11px] font-medium text-white">
                            {dl.qualityLabel} · {dl.ext.toUpperCase()}
                          </span>
                          <p className="mt-1 font-mono text-[11px] text-emerald-300">
                            {formatBytes(dl.filesize)}
                          </p>
                        </td>

                        <td className="px-3 py-3">
                          <CopyIpBadge
                            ip={dl.ip}
                            ipv4={dl.ipv4}
                            ipv6={dl.ipv6}
                          />
                          <p className="mt-1 truncate text-[11px] text-slate-400">
                            {dl.city ? `${dl.city}, ` : ""}
                            {dl.country} · {dl.device}
                          </p>
                        </td>

                        <td className="px-3 py-3">
                          <p className="text-slate-200">
                            {formatRelativeTime(dl.timestamp)}
                          </p>
                          <p className="font-mono text-[10px] text-slate-500">
                            {formatShortDateTime(dl.timestamp)}
                          </p>
                        </td>

                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center justify-end gap-1">
                            <button
                              type="button"
                              disabled={Boolean(downloadingKey)}
                              onClick={() => handleDirectDownload(dl)}
                              className="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-50"
                            >
                              {primaryBusy ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Download className="h-3 w-3" />
                              )}
                              {dl.ext.toUpperCase()}
                            </button>

                            {dl.mode === "video" && (
                              <button
                                type="button"
                                disabled={Boolean(downloadingKey)}
                                onClick={() =>
                                  handleDirectDownload(dl, "audio")
                                }
                                title="Download Audio MP3"
                                className="rounded-md border border-white/10 bg-white/[0.03] p-1.5 text-slate-300 transition hover:border-white/20 hover:text-white disabled:opacity-50"
                              >
                                {mp3Busy ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Headphones className="h-3.5 w-3.5" />
                                )}
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => handleDeleteDownload(dl.id)}
                              title="Delete from Download Vault"
                              className="rounded-md p-1.5 text-slate-500 transition hover:bg-rose-500/10 hover:text-rose-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* 20 Per Page Pagination Footer */}
      {data && (
        <AdminPagination
          page={data.page}
          totalPages={data.totalPages}
          totalItems={data.totalItems}
          pageSize={data.pageSize}
          onPageChange={setPage}
          itemLabel={
            tabMode === "downloads"
              ? "saved downloads"
              : tabMode === "sessions"
              ? "user journeys"
              : "events"
          }
        />
      )}
    </div>
  );
}
