"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  Download,
  ExternalLink,
  KeyRound,
  Lightbulb,
  Loader2,
  Search,
  Stethoscope,
  Terminal,
  Trash2,
  XCircle,
} from "lucide-react";
import { PLATFORMS, PlatformId, formatBytes } from "@/lib/platforms";
import type { AdminErrorsPayload, CleanActivityItem } from "@/lib/analytics";
import { PlatformIcon } from "@/components/PlatformIcons";
import {
  AdminPagination,
  CopyIpBadge,
  formatRelativeTime,
  formatShortDateTime,
  useAdminContext,
} from "@/components/admin/AdminContext";

const PAGE_SIZE = 20;

interface RootCauseDiagnosis {
  code: string;
  headline: string;
  explanation: string;
  fixHint: string;
}

function analyzeErrorIncident(err: CleanActivityItem): RootCauseDiagnosis {
  const raw = `${err.errorDetails?.rawError || ""} ${err.errorMessage || ""} ${
    err.errorDetails?.stderr || ""
  }`;
  const code = err.errorDetails?.errorCode;

  if (
    code === "COOKIES_ROTATED" ||
    /cookies are no longer valid/i.test(raw)
  ) {
    return {
      code: "COOKIES_ROTATED",
      headline: "Stored YouTube Account Cookies Rotated / Invalidated",
      explanation:
        "YouTube rotated the browser session token (SIDCC), invalidating the cookies stored in MongoDB and falling back to unauthenticated guest access.",
      fixHint:
        "Open Settings → re-export YouTube cookies from a fresh Incognito window via youtube.com/robots.txt and close Incognito immediately.",
    };
  }

  if (
    code === "HTTP_403_FORBIDDEN" ||
    /HTTP Error 403|403:?\s*Forbidden|unable to download video data/i.test(raw)
  ) {
    return {
      code: "HTTP_403_FORBIDDEN",
      headline: "Upstream CDN Rejected Stream Download (HTTP 403 Forbidden)",
      explanation:
        err.platformId === "youtube"
          ? "YouTube's video CDN rejected the direct HTTPS DASH stream (typically caused by missing video-bound GVS PO-Token on datacenter IPs or expired session cookies during stream fetch)."
          : "The media CDN rejected the stream token due to IP/header mismatch or expired signed URL.",
      fixHint:
        err.platformId === "youtube"
          ? "Ensure the HLS (protocol^=m3u8) stream selector fix is deployed to production, and verify YouTube cookies are valid in Settings."
          : "Click 'Diagnose URL' or 'Test Download' to verify whether fresh extraction resolves the signed stream URL.",
    };
  }

  if (
    code === "BOT_CHECK_AUTH" ||
    /not a bot|sign in to confirm|authenticated server access/i.test(raw)
  ) {
    return {
      code: "BOT_CHECK_AUTH",
      headline: "Platform Datacenter Anti-Bot / Sign-In Challenge",
      explanation:
        "The media platform flagged the serverless datacenter IP and requested authenticated cookies before returning stream metadata.",
      fixHint:
        "Upload fresh Netscape cookies.txt in Settings (stored live in MongoDB) or configure an outbound residential proxy.",
    };
  }

  if (
    code === "AUTH_OR_PRIVATE_MEDIA" ||
    /private|login required|members-only|age-restricted/i.test(raw)
  ) {
    return {
      code: "AUTH_OR_PRIVATE_MEDIA",
      headline: "Private, Age-Restricted, or Login-Gated Media",
      explanation:
        "The target video/reel is not publicly accessible to guest sessions (private account, stories, or age-restricted content).",
      fixHint:
        "Verify the URL in a private browser tab. Public links work automatically; restricted links require logged-in platform cookies.",
    };
  }

  if (
    code === "FORMAT_UNAVAILABLE" ||
    /Requested format is not available|no video formats/i.test(raw)
  ) {
    return {
      code: "FORMAT_UNAVAILABLE",
      headline: "Requested Stream Format / Resolution Unavailable",
      explanation:
        "The requested format selector (-f) did not match any playable stream returned by the extractor.",
      fixHint:
        "Run 'Diagnose URL' to inspect available video/audio tiers for this link.",
    };
  }

  if (
    code === "FFMPEG_MUX_ERROR" ||
    /ffmpeg|Postprocessing|Conversion failed/i.test(raw)
  ) {
    return {
      code: "FFMPEG_MUX_ERROR",
      headline: "FFmpeg Stream Merge / Audio Conversion Error",
      explanation:
        "Stream bytes downloaded, but FFmpeg failed while muxing separate video+audio tracks or transcoding audio.",
      fixHint:
        "Check FFmpeg binary readiness in Settings and inspect raw stderr below for codec details.",
    };
  }

  if (code === "EXECUTION_TIMEOUT" || /timed out|timeout/i.test(raw)) {
    return {
      code: "EXECUTION_TIMEOUT",
      headline: "Upstream Extraction / Download Timed Out",
      explanation:
        "yt-dlp did not receive stream data within the execution window (slow upstream CDN or very large 4K file on serverless).",
      fixHint:
        "Test with 720p/1080p MP4 or verify upstream network latency in Settings.",
    };
  }

  return {
    code: code || "EXTRACTOR_ERROR",
    headline: "Extractor / Media Pipeline Error",
    explanation:
      "yt-dlp returned a non-zero exit code while processing this URL.",
    fixHint:
      "Expand 'Debug Logs & Context' below or click 'Diagnose URL' to inspect live extractor output.",
  };
}

function AdminErrorsContent() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") || "";

  const { days, syncTick, markSynced, triggerSync } = useAdminContext();

  const [platformFilter, setPlatformFilter] = useState<string>("all");
  const [stageFilter, setStageFilter] = useState<"all" | "extract" | "download">(
    "all"
  );
  const [search, setSearch] = useState<string>(initialQuery);
  const [debouncedSearch, setDebouncedSearch] = useState<string>(initialQuery);
  const [page, setPage] = useState<number>(1);

  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [testingDownloadId, setTestingDownloadId] = useState<string | null>(
    null
  );
  const [testBanner, setTestBanner] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [clearingAll, setClearingAll] = useState(false);

  const [data, setData] = useState<AdminErrorsPayload | null>(null);
  const [loading, setLoading] = useState(true);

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
      view: "errors",
      days: String(days),
      platform: platformFilter,
      stage: stageFilter,
      q: debouncedSearch,
      page: String(page),
      pageSize: String(PAGE_SIZE),
    });

    fetch(`/api/admin/analytics?${qs.toString()}`, { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error("Failed to load errors.");
        return (await res.json()) as AdminErrorsPayload;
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
    platformFilter,
    stageFilter,
    debouncedSearch,
    page,
    syncTick,
    markSynced,
  ]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCopyDebugReport = (
    err: CleanActivityItem,
    diagnosis: RootCauseDiagnosis
  ) => {
    const report = {
      id: err.id,
      timestampIso: new Date(err.timestamp).toISOString(),
      stage: err.type,
      errorCode: diagnosis.code,
      diagnosis: diagnosis.headline,
      platform: err.platformId,
      url: err.url,
      title: err.title,
      requestedMode: err.mode,
      requestedQuality: err.qualityLabel,
      requestedExt: err.ext,
      formatSelector: err.errorDetails?.formatSelector || err.formatSelector,
      latencyMs: err.durationMs,
      errorMessage: err.errorMessage,
      engineDebug: err.errorDetails || null,
      client: {
        ipv4: err.ipv4 || err.ip,
        ipv6: err.ipv6 || null,
        location: [err.city, err.region, err.country].filter(Boolean).join(", "),
        timezone: err.timezone || null,
        device: err.device,
        browser: err.browser,
        os: err.os,
        screen: err.screen || null,
        userAgent: err.userAgent || null,
      },
    };

    navigator.clipboard
      ?.writeText(JSON.stringify(report, null, 2))
      .then(() => {
        setCopiedId(err.id);
        setTimeout(() => setCopiedId(null), 1600);
      });
  };

  const handleTestDownload = async (err: CleanActivityItem) => {
    if (!err.url || testingDownloadId) return;
    setTestingDownloadId(err.id);
    setTestBanner(null);

    try {
      const mode = err.mode || "video";
      const res = await fetch("/api/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: err.url,
          mode,
          ext: err.ext || (mode === "audio" ? "mp3" : "mp4"),
          title: err.title || "debug-test",
          qualityLabel: err.qualityLabel || "HD",
          adminDownload: true,
        }),
      });

      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json?.error || `HTTP ${res.status}`);
      }

      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = `${(err.title || "toolix-verified").slice(0, 50)}.${
        mode === "audio" ? "mp3" : "mp4"
      }`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(blobUrl);

      setTestBanner({
        ok: true,
        text: `Live download succeeded (${formatBytes(
          blob.size
        )})! This URL now downloads cleanly with current engine settings.`,
      });
    } catch (e: unknown) {
      setTestBanner({
        ok: false,
        text: `Live download test failed: ${
          e instanceof Error ? e.message : "Unknown error"
        }`,
      });
    } finally {
      setTestingDownloadId(null);
    }
  };

  const handleDismissError = async (eventId: string) => {
    await fetch(`/api/admin/analytics?eventId=${encodeURIComponent(eventId)}`, {
      method: "DELETE",
    }).catch(() => {});
    triggerSync();
  };

  const handleClearAllErrors = async () => {
    setClearingAll(true);
    try {
      await fetch("/api/admin/analytics?scope=errors", { method: "DELETE" });
      setConfirmClearAll(false);
      setPage(1);
      triggerSync();
    } finally {
      setClearingAll(false);
    }
  };

  const errors = data?.errors ?? [];
  const activeStageTotal =
    stageFilter === "extract"
      ? data?.extractErrors ?? 0
      : stageFilter === "download"
      ? data?.downloadErrors ?? 0
      : data?.total ?? 0;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-white">
            Error Monitor &amp; Debug Logs
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Root-cause analysis, raw `yt-dlp` stderr traces, cookie/auth state,
            format selectors, and full visitor IPv4/IPv6 context.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/settings"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-indigo-400/40 hover:bg-indigo-500/10 hover:text-white"
          >
            <Stethoscope className="h-3.5 w-3.5 text-indigo-400" />
            Cookie &amp; Engine Settings
          </Link>

          {data && data.total > 0 && (
            <>
              {confirmClearAll ? (
                <div className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-xs">
                  <span className="text-rose-200">Clear all error logs?</span>
                  <button
                    type="button"
                    disabled={clearingAll}
                    onClick={handleClearAllErrors}
                    className="rounded bg-rose-500 px-2 py-0.5 font-semibold text-white hover:bg-rose-400 disabled:opacity-50"
                  >
                    {clearingAll ? "Clearing..." : "Confirm"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearAll(false)}
                    className="px-1.5 py-0.5 text-slate-300 hover:text-white"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-300 transition hover:border-rose-500/40 hover:bg-rose-500/15 hover:text-rose-200"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear Errors
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => {
            setStageFilter("all");
            setPage(1);
          }}
          className={`rounded-xl border p-4 text-left transition ${
            stageFilter === "all"
              ? "border-rose-500/40 bg-rose-500/[0.07]"
              : "border-white/[0.08] bg-[#0c0e16] hover:border-white/[0.14]"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">
              Total Incidents ({days}D)
            </span>
            <AlertTriangle className="h-4 w-4 text-rose-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-white">
            {data?.total ?? 0}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            All failed extractions &amp; downloads
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setStageFilter((prev) => (prev === "extract" ? "all" : "extract"));
            setPage(1);
          }}
          className={`rounded-xl border p-4 text-left transition ${
            stageFilter === "extract"
              ? "border-amber-500/40 bg-amber-500/[0.07]"
              : "border-white/[0.08] bg-[#0c0e16] hover:border-white/[0.14]"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">
              Extraction Failures
            </span>
            <XCircle className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-white">
            {data?.extractErrors ?? 0}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Bot checks / expired cookies / private URLs
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setStageFilter((prev) =>
              prev === "download" ? "all" : "download"
            );
            setPage(1);
          }}
          className={`rounded-xl border p-4 text-left transition ${
            stageFilter === "download"
              ? "border-orange-500/40 bg-orange-500/[0.07]"
              : "border-white/[0.08] bg-[#0c0e16] hover:border-white/[0.14]"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-400">
              Stream / Download Failures
            </span>
            <XCircle className="h-4 w-4 text-orange-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-white">
            {data?.downloadErrors ?? 0}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            CDN 403 Forbidden / muxer / timeout errors
          </div>
        </button>
      </div>

      {/* Filter & Platform Chips Bar */}
      <div className="flex flex-col justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#0c0e16] p-3.5 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search IPv4, IPv6, error code, stderr trace, media URL, or country..."
            className="w-full rounded-lg border border-white/[0.08] bg-[#08090e] py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-indigo-500/50 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setPlatformFilter("all");
              setPage(1);
            }}
            className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
              platformFilter === "all"
                ? "bg-white/10 text-white"
                : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-200"
            }`}
          >
            All Platforms
          </button>

          {(data?.byPlatform ?? []).map((p) => {
            const meta = PLATFORMS[p.id as PlatformId] || PLATFORMS.universal;
            const active = platformFilter === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setPlatformFilter((prev) => (prev === p.id ? "all" : p.id));
                  setPage(1);
                }}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? "border-indigo-500/40 bg-indigo-500/15 text-indigo-200"
                    : "border-white/[0.08] bg-white/[0.02] text-slate-300 hover:border-white/[0.15]"
                }`}
              >
                <PlatformIcon
                  platform={p.id as PlatformId}
                  className="h-3 w-3"
                />
                <span>{meta?.name || p.id}</span>
                <span className="font-mono text-[10px] text-rose-300">
                  {p.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Retry Banner */}
      {testBanner && (
        <div
          className={`flex items-center justify-between rounded-xl border px-4 py-2.5 text-xs ${
            testBanner.ok
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
              : "border-rose-500/30 bg-rose-500/10 text-rose-200"
          }`}
        >
          <span>{testBanner.text}</span>
          <button
            type="button"
            onClick={() => setTestBanner(null)}
            className="ml-4 text-slate-400 hover:text-white"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Incident List */}
      {loading && !data ? (
        <div className="flex items-center justify-center rounded-xl border border-white/[0.08] bg-[#0c0e16] py-20 text-sm text-slate-400">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-indigo-400" />
          Loading error incidents...
        </div>
      ) : errors.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-white/[0.08] bg-[#0c0e16] py-16 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-full border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <h3 className="mt-3 text-sm font-semibold text-white">
            Zero Error Incidents
          </h3>
          <p className="mt-1 max-w-sm text-xs text-slate-400">
            No extraction or download failures match your current window and
            filters.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {errors.map((err) => {
            const pMeta = err.platformId
              ? PLATFORMS[err.platformId] || PLATFORMS.universal
              : undefined;
            const isDownloadErr = err.type === "download";
            const diagnosis = analyzeErrorIncident(err);
            const isExpanded = Boolean(expandedIds[err.id]);
            const dbg = err.errorDetails;
            const locationLabel = [err.city, err.region, err.country]
              .filter(Boolean)
              .join(", ");

            return (
              <div
                key={err.id}
                className="rounded-xl border border-white/[0.08] bg-[#0c0e16] p-4 transition hover:border-rose-500/25"
              >
                {/* Top Header Row */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                        isDownloadErr
                          ? "border-orange-500/35 bg-orange-500/15 text-orange-300"
                          : "border-rose-500/35 bg-rose-500/15 text-rose-300"
                      }`}
                    >
                      {isDownloadErr ? "Download Failed" : "Extract Failed"}
                    </span>

                    <span className="rounded-md border border-rose-500/25 bg-rose-950/40 px-2 py-0.5 font-mono text-[10px] font-semibold text-rose-200">
                      {diagnosis.code}
                    </span>

                    {err.platformId && (
                      <span className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-xs font-medium text-slate-200">
                        <PlatformIcon
                          platform={err.platformId}
                          className="h-3.5 w-3.5"
                        />
                        {pMeta?.name || err.platformId}
                      </span>
                    )}

                    {dbg?.authSource && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/25 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] text-amber-200">
                        <KeyRound className="h-2.5 w-2.5" />
                        cookies: {dbg.authSource}
                      </span>
                    )}

                    <CopyIpBadge
                      ip={err.ip}
                      ipv4={err.ipv4}
                      ipv6={err.ipv6}
                      inline
                    />

                    <span className="text-xs text-slate-400">
                      {locationLabel || "Unknown"} · {err.device} ({err.browser}{" "}
                      / {err.os})
                    </span>

                    {typeof err.durationMs === "number" && (
                      <span className="font-mono text-[11px] text-slate-500">
                        {err.durationMs}ms
                      </span>
                    )}
                  </div>

                  {/* Right Actions */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      title={formatShortDateTime(err.timestamp)}
                      className="mr-1 inline-flex items-center gap-1 font-mono text-xs text-slate-400"
                    >
                      <Clock className="h-3 w-3 text-slate-500" />
                      {formatRelativeTime(err.timestamp)} (
                      {formatShortDateTime(err.timestamp)})
                    </span>

                    <button
                      type="button"
                      onClick={() => toggleExpand(err.id)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                        isExpanded
                          ? "border-indigo-500/40 bg-indigo-500/20 text-white"
                          : "border-white/[0.1] bg-white/[0.03] text-slate-200 hover:border-white/20"
                      }`}
                    >
                      {isExpanded ? (
                        <ChevronDown className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronRight className="h-3.5 w-3.5" />
                      )}
                      <Terminal className="h-3 w-3 text-indigo-400" />
                      Debug Logs
                    </button>

                    {err.url && (
                      <>
                        <button
                          type="button"
                          disabled={Boolean(testingDownloadId)}
                          onClick={() => handleTestDownload(err)}
                          title="Retry live download right now with current engine settings"
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-200 transition hover:border-emerald-400/50 hover:bg-emerald-500/20 hover:text-white disabled:opacity-50"
                        >
                          {testingDownloadId === err.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <Download className="h-3 w-3" />
                          )}
                          Test Download
                        </button>

                        <Link
                          href={`/admin/settings?testUrl=${encodeURIComponent(
                            err.url
                          )}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1 text-xs font-medium text-indigo-200 transition hover:border-indigo-400/50 hover:bg-indigo-500/20 hover:text-white"
                        >
                          <Stethoscope className="h-3 w-3" />
                          Diagnose URL
                        </Link>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={() => handleCopyDebugReport(err, diagnosis)}
                      title="Copy full JSON debug report"
                      className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.02] px-2 py-1 text-xs text-slate-300 transition hover:border-white/20 hover:text-white"
                    >
                      {copiedId === err.id ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDismissError(err.id)}
                      title="Delete error log"
                      className="rounded-lg border border-white/[0.08] bg-white/[0.02] p-1.5 text-slate-400 transition hover:border-rose-500/30 hover:bg-rose-500/10 hover:text-rose-300"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Target Media & Requested Spec */}
                {(err.url || err.title) && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
                    {err.title && (
                      <span className="font-medium text-slate-100">
                        {err.title}
                      </span>
                    )}
                    {err.mode && (
                      <span className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-[10px] uppercase text-slate-300">
                        {err.mode}
                        {err.ext ? ` · ${err.ext}` : ""}
                      </span>
                    )}
                    {err.qualityLabel && (
                      <span className="rounded bg-indigo-500/15 px-1.5 py-0.5 font-mono text-[10px] text-indigo-200">
                        {err.qualityLabel}
                      </span>
                    )}
                    {err.url && (
                      <a
                        href={err.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 truncate font-mono text-indigo-300 hover:text-indigo-200 hover:underline"
                      >
                        <span className="max-w-[540px] truncate">{err.url}</span>
                        <ExternalLink className="h-3 w-3 shrink-0" />
                      </a>
                    )}
                  </div>
                )}

                {/* Primary Error Output */}
                <div className="mt-3 rounded-lg border border-rose-500/25 bg-rose-950/25 px-3 py-2 font-mono text-xs leading-relaxed text-rose-200">
                  {dbg?.rawError || err.errorMessage || "Unspecified runtime error."}
                </div>

                {/* Smart Root Cause & Fix Summary */}
                <div className="mt-2.5 flex items-start gap-2.5 rounded-lg border border-amber-500/20 bg-amber-500/[0.05] px-3 py-2 text-xs">
                  <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  <div className="space-y-0.5">
                    <p className="font-semibold text-amber-200">
                      {diagnosis.headline}
                    </p>
                    <p className="text-slate-300">{diagnosis.explanation}</p>
                    <p className="text-[11px] text-indigo-300">
                      <strong>Fix:</strong> {diagnosis.fixHint}
                    </p>
                  </div>
                </div>

                {/* Expanded Technical Debug Inspector & Raw Stderr */}
                {isExpanded && (
                  <div className="mt-3 space-y-3 rounded-xl border border-white/[0.08] bg-[#08090e] p-4 text-xs">
                    {/* Execution Metadata Grid */}
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                      <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-2.5">
                        <div className="text-[10px] uppercase tracking-wider text-slate-500">
                          Pipeline Endpoint
                        </div>
                        <div className="mt-0.5 font-mono text-slate-200">
                          {err.path ||
                            (err.type === "download"
                              ? "/api/download"
                              : "/api/extract")}{" "}
                          · {err.durationMs ?? 0}ms
                        </div>
                      </div>

                      <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-2.5">
                        <div className="text-[10px] uppercase tracking-wider text-slate-500">
                          Engine &amp; Runtime
                        </div>
                        <div className="mt-0.5 font-mono text-slate-200">
                          yt-dlp {dbg?.ytDlpVersion || "active"} ·{" "}
                          {dbg?.runtimeEnv || "server"} · FFmpeg:{" "}
                          {dbg?.ffmpegReady === false ? "missing" : "ready"}
                        </div>
                      </div>

                      <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-2.5">
                        <div className="text-[10px] uppercase tracking-wider text-slate-500">
                          Auth &amp; Retry State
                        </div>
                        <div className="mt-0.5 font-mono text-slate-200">
                          Cookies: {dbg?.authSource || "not recorded"}
                          {dbg?.cookiesRotated ? " (ROTATED!)" : ""}
                          {dbg?.retriedHls ? " · HLS retried" : ""}
                        </div>
                      </div>

                      <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-2.5">
                        <div className="text-[10px] uppercase tracking-wider text-slate-500">
                          Visitor Network &amp; Env
                        </div>
                        <div className="mt-0.5 font-mono text-slate-200">
                          {err.timezone || locationLabel || "Unknown"}
                          {err.screen ? ` · ${err.screen}` : ""}
                          {err.network ? ` · ${err.network}` : ""}
                        </div>
                      </div>
                    </div>

                    {/* Format Selector & Sanitized CLI Flags */}
                    {(dbg?.formatSelector ||
                      err.formatSelector ||
                      dbg?.commandArgs) && (
                      <div className="space-y-2">
                        {(dbg?.formatSelector || err.formatSelector) && (
                          <div>
                            <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                              Format Selector (-f)
                            </div>
                            <pre className="overflow-x-auto rounded-lg border border-white/[0.06] bg-black/40 p-2 font-mono text-[11px] text-sky-300">
                              {dbg?.formatSelector || err.formatSelector}
                            </pre>
                          </div>
                        )}

                        {dbg?.commandArgs && (
                          <div>
                            <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                              yt-dlp Execution Flags
                            </div>
                            <pre className="overflow-x-auto rounded-lg border border-white/[0.06] bg-black/40 p-2 font-mono text-[11px] text-slate-300">
                              yt-dlp {dbg.commandArgs}
                            </pre>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Raw Stderr Trace */}
                    <div>
                      <div className="mb-1 flex items-center justify-between">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                          Raw Engine Stderr / Trace Log
                        </span>
                        {dbg?.warnings && dbg.warnings.length > 0 && (
                          <span className="font-mono text-[10px] text-amber-300">
                            {dbg.warnings.length} warning(s) captured
                          </span>
                        )}
                      </div>
                      <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-rose-500/20 bg-black/60 p-3 font-mono text-[11px] leading-relaxed text-rose-200/95">
                        {dbg?.stderr ||
                          dbg?.rawError ||
                          err.errorMessage ||
                          "No raw stderr captured (legacy incident recorded prior to verbose stderr logging). Click 'Diagnose URL' above to run a live verbose capture."}
                      </pre>
                    </div>

                    {/* Client User-Agent */}
                    {err.userAgent && (
                      <div className="border-t border-white/[0.06] pt-2 font-mono text-[10px] text-slate-500">
                        User-Agent: {err.userAgent}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* 20 Per Page Pagination Footer */}
      {data && (
        <AdminPagination
          page={data.page}
          totalPages={data.totalPages}
          totalItems={activeStageTotal}
          pageSize={data.pageSize}
          onPageChange={setPage}
          itemLabel="error incidents"
        />
      )}
    </div>
  );
}

export default function AdminErrorsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-20 text-sm text-slate-400">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-indigo-400" />
          Loading Error Monitor...
        </div>
      }
    >
      <AdminErrorsContent />
    </Suspense>
  );
}
