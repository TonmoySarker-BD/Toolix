"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Clock,
  Database,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileDown,
  Film,
  Globe,
  HardDrive,
  Headphones,
  KeyRound,
  Laptop,
  Loader2,
  Lock,
  LogOut,
  Play,
  RefreshCw,
  Search,
  Server,
  ShieldCheck,
  Smartphone,
  Trash2,
  TrendingUp,
  Upload,
  Users,
  Zap,
} from "lucide-react";
import {
  PLATFORMS,
  PlatformId,
  formatBytes,
  formatDuration,
} from "@/lib/platforms";
import { EngineStatus } from "@/lib/types";
import type {
  DashboardAnalyticsPayload,
  DownloadHistoryRecord,
} from "@/lib/analytics";
import { PlatformIcon } from "./PlatformIcons";

type AdminTab = "overview" | "downloads" | "crm" | "errors" | "engine";

interface AdminSettingsResponse {
  engine: EngineStatus;
  dynamicSettings: {
    hasCookies: boolean;
    cookieRows: number;
    youtubeCookiesCount?: number;
    hasYouTubeLoginTokens?: boolean;
    expiredCookiesCount?: number;
    proxyUrl: string;
    envProxyConfigured: boolean;
    updatedAt: number | null;
  };
}

interface DiagnosticTestResult {
  ok: boolean;
  latencyMs: number;
  title?: string;
  uploader?: string | null;
  platformId?: string;
  extractor?: string;
  maxHeight?: number | null;
  videoFormatsCount?: number;
  audioFormatsCount?: number;
  error?: string;
  warnings?: string[];
  cookiesRotated?: boolean;
  botBlocked?: boolean;
}

function formatRelativeTime(ts: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

export function AdminDashboard() {
  // Auth state
  const [authChecking, setAuthChecking] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [passwordConfigured, setPasswordConfigured] = useState(true);
  const [passwordInput, setPasswordInput] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Dashboard state
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [days, setDays] = useState<number>(30);
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [platformFilter, setPlatformFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");

  const [analytics, setAnalytics] = useState<DashboardAnalyticsPayload | null>(
    null
  );
  const [settingsData, setSettingsData] =
    useState<AdminSettingsResponse | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  // Admin direct download from Download History
  const [adminDownloadingKey, setAdminDownloadingKey] = useState<string | null>(
    null
  );
  const [adminDownloadNotice, setAdminDownloadNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Engine & Cookie Manager form state
  const [cookiesDraft, setCookiesDraft] = useState("");
  const [proxyDraft, setProxyDraft] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsFeedback, setSettingsFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const cookieFileRef = useRef<HTMLInputElement>(null);

  // Live URL Tester state
  const [testUrl, setTestUrl] = useState(
    "https://www.youtube.com/watch?v=aqz-KE-bpKQ"
  );
  const [testingUrl, setTestingUrl] = useState(false);
  const [testResult, setTestResult] = useState<DiagnosticTestResult | null>(
    null
  );

  // Confirm clear logs toggle
  const [confirmClear, setConfirmClear] = useState<
    null | "events" | "downloads" | "all"
  >(null);
  const [clearingLogs, setClearingLogs] = useState(false);

  // Check initial auth session
  useEffect(() => {
    fetch("/api/admin/auth")
      .then((res) => res.json())
      .then((data) => {
        setAuthenticated(Boolean(data?.authenticated));
        setPasswordConfigured(Boolean(data?.passwordConfigured));
      })
      .catch(() => {
        setAuthenticated(false);
      })
      .finally(() => {
        setAuthChecking(false);
      });
  }, []);

  const fetchDashboardData = useCallback(async () => {
    if (!authenticated) return;
    setLoadingData(true);
    setDataError(null);

    try {
      const qs = new URLSearchParams({
        days: String(days),
        type: typeFilter,
        status: statusFilter,
        platform: platformFilter,
        q: searchQuery,
      });

      const [analyticsRes, settingsRes] = await Promise.all([
        fetch(`/api/admin/analytics?${qs.toString()}`),
        fetch("/api/admin/settings"),
      ]);

      if (analyticsRes.status === 401 || settingsRes.status === 401) {
        setAuthenticated(false);
        return;
      }

      const analyticsJson = await analyticsRes.json();
      if (!analyticsRes.ok) {
        throw new Error(analyticsJson?.error || "Failed to load analytics.");
      }
      setAnalytics(analyticsJson as DashboardAnalyticsPayload);

      if (settingsRes.ok) {
        const sJson = (await settingsRes.json()) as AdminSettingsResponse;
        setSettingsData(sJson);
        setProxyDraft((prev) =>
          prev === "" ? sJson.dynamicSettings.proxyUrl || "" : prev
        );
      }
    } catch (err: unknown) {
      setDataError(
        err instanceof Error ? err.message : "Failed to load dashboard data."
      );
    } finally {
      setLoadingData(false);
    }
  }, [
    authenticated,
    days,
    typeFilter,
    statusFilter,
    platformFilter,
    searchQuery,
  ]);

  useEffect(() => {
    if (!authenticated) return;
    const timer = setTimeout(() => {
      fetchDashboardData();
    }, 180);
    return () => clearTimeout(timer);
  }, [authenticated, fetchDashboardData]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordInput.trim()) return;
    setAuthLoading(true);
    setAuthError(null);

    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: passwordInput }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Login failed.");
      }
      setPasswordInput("");
      setAuthenticated(true);
    } catch (err: unknown) {
      setAuthError(
        err instanceof Error ? err.message : "Authentication failed."
      );
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/admin/auth", { method: "DELETE" }).catch(() => {});
    setAuthenticated(false);
    setAnalytics(null);
  };

  const handleAdminDownloadItem = async (
    item: Omit<DownloadHistoryRecord, "createdAt">,
    overrideMode?: "video" | "audio"
  ) => {
    if (adminDownloadingKey) return;
    const mode = overrideMode || item.mode;
    const key = `${item.id}-${mode}`;
    setAdminDownloadingKey(key);
    setAdminDownloadNotice(null);

    try {
      const isSameMode = mode === item.mode;
      const res = await fetch("/api/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: item.url,
          mode,
          formatSelector: isSameMode
            ? item.formatSelector
            : mode === "audio"
            ? "bestaudio/best"
            : undefined,
          ext: isSameMode ? item.ext : mode === "audio" ? "mp3" : "mp4",
          audioQualityArg:
            mode === "audio" ? item.audioQualityArg || "0" : undefined,
          title: item.title,
          qualityLabel: isSameMode
            ? item.qualityLabel
            : mode === "audio"
            ? "MP3 320 kbps"
            : "HD MP4",
          adminDownload: true,
        }),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson?.error || "Download failed.");
      }

      const disposition = res.headers.get("Content-Disposition") || "";
      let filename = item.filename || `${item.title.slice(0, 60)}.${item.ext}`;
      const utf8Match = disposition.match(/filename\*=UTF-8''([^;]+)/i);
      const asciiMatch = disposition.match(/filename="([^"]+)"/i);
      if (utf8Match?.[1]) {
        try {
          filename = decodeURIComponent(utf8Match[1]);
        } catch {
          filename = utf8Match[1];
        }
      } else if (asciiMatch?.[1]) {
        filename = asciiMatch[1];
      }

      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = blobUrl;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 15000);

      setAdminDownloadNotice({
        type: "success",
        text: `Downloaded "${filename}" (${formatBytes(blob.size)})`,
      });
    } catch (err: unknown) {
      setAdminDownloadNotice({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to download file.",
      });
    } finally {
      setAdminDownloadingKey(null);
    }
  };

  const handleDeleteHistoryItem = async (id: string) => {
    await fetch(`/api/admin/analytics?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    }).catch(() => {});
    await fetchDashboardData();
  };

  const handleExportCsv = () => {
    if (activeTab === "downloads" && analytics?.downloadHistory.length) {
      const headers = [
        "Timestamp (ISO)",
        "Platform",
        "Title",
        "Uploader",
        "URL",
        "Mode",
        "Quality",
        "Format",
        "Filename",
        "Size (Bytes)",
        "Country",
        "City",
        "Device",
        "Browser",
        "OS",
        "Masked IP",
      ];
      const escapeCsv = (val: unknown) => {
        const s = val === null || val === undefined ? "" : String(val);
        return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
      };
      const rows = analytics.downloadHistory.map((d) =>
        [
          new Date(d.timestamp).toISOString(),
          d.platformId,
          d.title,
          d.uploader || "",
          d.url,
          d.mode,
          d.qualityLabel,
          d.ext,
          d.filename,
          d.filesize,
          d.country,
          d.city || "",
          d.device,
          d.browser,
          d.os,
          d.ipMasked,
        ]
          .map(escapeCsv)
          .join(",")
      );
      const csv = [headers.join(","), ...rows].join("\n");
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = `toolix-download-history-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
      return;
    }

    if (!analytics?.recentEvents.length) return;
    const headers = [
      "Timestamp (ISO)",
      "Type",
      "Status",
      "Platform",
      "Title",
      "URL",
      "Mode",
      "Quality",
      "Format",
      "Size (Bytes)",
      "Latency (ms)",
      "Country",
      "City",
      "Device",
      "Browser",
      "OS",
      "Referrer",
      "Masked IP",
      "Error",
    ];

    const escapeCsv = (val: unknown) => {
      const s = val === null || val === undefined ? "" : String(val);
      return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };

    const rows = analytics.recentEvents.map((ev) =>
      [
        new Date(ev.timestamp).toISOString(),
        ev.type,
        ev.status,
        ev.platformId || "",
        ev.title || "",
        ev.url || ev.path || "",
        ev.mode || "",
        ev.qualityLabel || "",
        ev.ext || "",
        ev.filesize ?? "",
        ev.durationMs ?? "",
        ev.country,
        ev.city || "",
        ev.device,
        ev.browser,
        ev.os,
        ev.referrer,
        ev.ipMasked,
        ev.errorMessage || "",
      ]
        .map(escapeCsv)
        .join(",")
    );

    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = blobUrl;
    a.download = `toolix-crm-events-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 10000);
  };

  const handleClearLogs = async (scope: "events" | "downloads" | "all") => {
    setClearingLogs(true);
    try {
      const res = await fetch(`/api/admin/analytics?scope=${scope}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setConfirmClear(null);
        await fetchDashboardData();
      }
    } finally {
      setClearingLogs(false);
    }
  };

  const handleCookieFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 512 * 1024) {
      setSettingsFeedback({
        type: "error",
        text: "Cookies file exceeds 512 KB limit.",
      });
      e.target.value = "";
      return;
    }
    const content = await file.text();
    setCookiesDraft(content);
    setSettingsFeedback({
      type: "success",
      text: `Loaded "${file.name}" — click "Save Engine Config" to store in MongoDB.`,
    });
    e.target.value = "";
  };

  const handleSaveSettings = async (clearCookies = false) => {
    setSavingSettings(true);
    setSettingsFeedback(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save",
          clearCookies,
          cookiesText: clearCookies ? undefined : cookiesDraft,
          proxyUrl: proxyDraft,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Failed to save settings.");
      }
      setSettingsData({
        engine: data.engine,
        dynamicSettings: data.dynamicSettings,
      });
      if (!clearCookies) setCookiesDraft("");
      setSettingsFeedback({
        type: "success",
        text: clearCookies
          ? "Cleared stored authentication cookies from MongoDB."
          : "Saved live to MongoDB (admin_settings)! Active across all extractions immediately.",
      });
    } catch (err: unknown) {
      setSettingsFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Could not save settings.",
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleRunTest = async (overrideUrl?: string) => {
    const target = (overrideUrl ?? testUrl).trim();
    if (!target) return;
    setTestingUrl(true);
    setTestResult(null);

    try {
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "test", testUrl: target }),
      });
      const data = (await res.json()) as DiagnosticTestResult;
      setTestResult(data);
    } catch (err: unknown) {
      setTestResult({
        ok: false,
        latencyMs: 0,
        error: err instanceof Error ? err.message : "Diagnostic test failed.",
      });
    } finally {
      setTestingUrl(false);
    }
  };

  const chartMax = useMemo(() => {
    if (!analytics?.dailySeries.length) return 1;
    let m = 1;
    for (const d of analytics.dailySeries) {
      m = Math.max(m, d.visits, d.extractions, d.downloads);
    }
    return m;
  }, [analytics]);

  // 1. Loading Session Check
  if (authChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#06070b] text-white">
        <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-[#0b0e18] px-6 py-4 shadow-2xl">
          <Loader2 className="h-5 w-5 animate-spin text-violet-400" />
          <span className="text-sm font-semibold">
            Loading Toolix Developer Console...
          </span>
        </div>
      </div>
    );
  }

  // 2. Password Login Screen
  if (!authenticated) {
    return (
      <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#06070b] px-4 py-12">
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0"
          style={{
            backgroundImage:
              "radial-gradient(ellipse 70% 50% at 50% -10%, rgba(109, 40, 217, 0.25), transparent 70%)",
          }}
        />
        <div className="relative z-10 w-full max-w-md rounded-3xl border border-white/15 bg-[#0b0e18] p-7 shadow-2xl sm:p-8">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-violet-400/40 bg-violet-950/80 text-violet-300">
                <Lock className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-lg font-extrabold text-white">
                  Toolix Developer CRM
                </h1>
                <p className="text-xs text-slate-300">
                  Analytics, Download History &amp; Engine Console
                </p>
              </div>
            </div>
            <Link
              href="/"
              className="rounded-xl border border-white/15 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-white/30 hover:text-white"
            >
              ← App
            </Link>
          </div>

          {!passwordConfigured && (
            <div className="mt-6 rounded-2xl border border-amber-400/40 bg-amber-950/60 p-4 text-xs leading-relaxed text-amber-100">
              <p className="font-bold text-amber-200">
                Setup Required: ADMIN_PASSWORD Not Set
              </p>
              <p className="mt-1">
                Add{" "}
                <code className="rounded bg-black/50 px-1.5 py-0.5 text-amber-200">
                  ADMIN_PASSWORD=your_strong_password
                </code>{" "}
                to <code className="rounded bg-black/50 px-1">.env.local</code>{" "}
                (or Vercel Environment Variables) and restart/redeploy to unlock
                this dashboard.
              </p>
            </div>
          )}

          {authError && (
            <div className="mt-5 flex items-center gap-2.5 rounded-xl border border-rose-500/50 bg-rose-950/80 p-3.5 text-xs text-rose-100">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-300" />
              <span>{authError}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="admin-password"
                className="block text-xs font-semibold text-slate-200"
              >
                Admin Password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="admin-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  disabled={!passwordConfigured || authLoading}
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Enter ADMIN_PASSWORD..."
                  className="w-full rounded-xl border border-white/15 bg-[#060811] px-4 py-3 pr-11 text-sm text-white placeholder-slate-500 focus:border-violet-400 focus:outline-none disabled:opacity-50"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute top-1/2 right-3 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-white"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={!passwordConfigured || authLoading}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-violet-400/30 bg-gradient-to-r from-violet-700 via-indigo-700 to-blue-700 px-5 py-3 text-sm font-bold text-white shadow-lg transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {authLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Verifying...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" />
                  <span>Unlock Developer Dashboard</span>
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    );
  }

  // 3. Authenticated Developer CRM & Analytics Dashboard
  const kpis = analytics?.kpis;
  const storage = analytics?.storage;

  return (
    <div className="min-h-screen bg-[#06070b] text-slate-100">
      {/* Top Sticky Command Header */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#06070b]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex items-center gap-2.5 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-500/35 bg-[#090b12] p-1.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/logo.png"
                  alt="Toolix"
                  width={24}
                  height={24}
                  className="h-6 w-6 object-contain"
                />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-base font-extrabold text-white">
                    Toolix
                  </span>
                  <span className="rounded-md border border-violet-400/40 bg-violet-950 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-violet-200">
                    DEV CRM
                  </span>
                </div>
                <p className="text-[11px] text-slate-400">
                  MongoDB Analytics &amp; Download History
                </p>
              </div>
            </Link>

            {/* Storage & Engine Health Pills */}
            <div className="hidden items-center gap-2 md:flex">
              {storage && (
                <span
                  title={
                    storage.mongoError ||
                    (storage.mongoConnected
                      ? `Connected to MongoDB (${storage.databaseName})`
                      : "Set MONGODB_URI to enable persistent storage")
                  }
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                    storage.mongoConnected
                      ? "border-emerald-400/40 bg-emerald-950/70 text-emerald-200"
                      : "border-amber-400/40 bg-amber-950/70 text-amber-200"
                  }`}
                >
                  <Database className="h-3 w-3" />
                  <span>
                    {storage.mongoConnected
                      ? `MongoDB (${storage.databaseName})`
                      : storage.mongoError
                      ? "MongoDB Connection Error"
                      : "MONGODB_URI Not Set"}
                  </span>
                </span>
              )}

              {settingsData?.engine && (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                    settingsData.engine.cookiesConfigured
                      ? "border-emerald-400/40 bg-emerald-950/70 text-emerald-200"
                      : "border-white/15 bg-white/5 text-slate-300"
                  }`}
                >
                  <KeyRound className="h-3 w-3" />
                  <span>
                    {settingsData.engine.cookiesConfigured
                      ? `Cookies: ${settingsData.engine.authSource}`
                      : "No Auth Cookies"}
                  </span>
                </span>
              )}
            </div>
          </div>

          {/* Right Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Time Window Switcher */}
            <div className="flex items-center rounded-xl border border-white/15 bg-[#0b0e18] p-1 text-xs font-bold">
              {[7, 30, 90].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDays(d)}
                  className={`rounded-lg px-2.5 py-1 transition ${
                    days === d
                      ? "bg-violet-700 text-white"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  {d}D
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={fetchDashboardData}
              disabled={loadingData}
              title="Refresh analytics"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#0b0e18] px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-white/30 hover:text-white disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingData ? "animate-spin" : ""}`}
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={
                activeTab === "downloads"
                  ? !analytics?.downloadHistory.length
                  : !analytics?.recentEvents.length
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#0b0e18] px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-white/30 hover:text-white disabled:opacity-40"
            >
              <FileDown className="h-3.5 w-3.5 text-cyan-300" />
              <span className="hidden sm:inline">Export CSV</span>
            </button>

            <Link
              href="/"
              target="_blank"
              className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-[#0b0e18] px-3 py-2 text-xs font-semibold text-slate-200 transition hover:border-white/30 hover:text-white"
            >
              <span className="hidden sm:inline">Live App</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/30 bg-rose-950/60 px-3 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-900"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 pb-2.5 sm:px-6 lg:px-8">
          {[
            {
              id: "overview" as const,
              label: "Overview & Analytics",
              icon: BarChart3,
              badge: null,
            },
            {
              id: "downloads" as const,
              label: "Download History",
              icon: Download,
              badge: storage?.totalDownloadHistoryCount ?? null,
            },
            {
              id: "crm" as const,
              label: "All Telemetry Logs",
              icon: Activity,
              badge: analytics?.recentEvents.length ?? null,
            },
            {
              id: "errors" as const,
              label: "Error Monitor",
              icon: AlertTriangle,
              badge: analytics?.recentErrors.length || null,
            },
            {
              id: "engine" as const,
              label: "Engine & Cookie Manager",
              icon: Server,
              badge: null,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition ${
                  isActive
                    ? "bg-violet-700 text-white shadow-md"
                    : "text-slate-300 hover:bg-white/5 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
                {tab.badge !== null && tab.badge > 0 && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] ${
                      tab.id === "errors"
                        ? "bg-rose-500/30 text-rose-100"
                        : "bg-black/40 text-white"
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-8">
        {/* MongoDB Connection Notice if unconfigured */}
        {storage && !storage.mongoConnected && (
          <div className="mb-6 rounded-2xl border border-amber-400/40 bg-amber-950/60 p-4 text-xs text-amber-100">
            <p className="font-bold text-amber-200">
              {storage.mongoError
                ? `MongoDB Connection Error: ${storage.mongoError}`
                : "MongoDB Not Configured Yet (MONGODB_URI)"}
            </p>
            <p className="mt-1 leading-relaxed">
              Add{" "}
              <code className="rounded bg-black/40 px-1.5 py-0.5 text-amber-200">
                MONGODB_URI=mongodb+srv://...
              </code>{" "}
              in <code className="rounded bg-black/40 px-1">.env.local</code>{" "}
              and Vercel Environment Variables so visits, analytics, and
              download history are stored in your{" "}
              <code className="rounded bg-black/40 px-1">
                {storage.databaseName}
              </code>{" "}
              MongoDB database.
            </p>
          </div>
        )}

        {dataError && (
          <div className="mb-6 flex items-center justify-between rounded-2xl border border-rose-500/50 bg-rose-950/80 p-4 text-xs text-rose-100">
            <div className="flex items-center gap-2.5">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-300" />
              <span>{dataError}</span>
            </div>
            <button
              type="button"
              onClick={fetchDashboardData}
              className="rounded-lg border border-white/20 px-2.5 py-1 font-bold text-white hover:bg-white/10"
            >
              Retry
            </button>
          </div>
        )}

        {/* TAB 1: OVERVIEW & ANALYTICS */}
        {activeTab === "overview" && kpis && analytics && (
          <div className="space-y-6">
            {/* 6 KPI Summary Cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
              <div className="rounded-2xl border border-white/15 bg-[#0b0e18] p-4 shadow-lg">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Total Visits ({days}d)</span>
                  <Users className="h-4 w-4 text-violet-400" />
                </div>
                <p className="mt-2 text-2xl font-extrabold text-white">
                  {kpis.totalVisits.toLocaleString()}
                </p>
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-300">
                  <span>{kpis.uniqueVisitors.toLocaleString()} unique</span>
                  <span className="inline-flex items-center gap-1 text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    {kpis.activeVisitors15m} live
                  </span>
                </div>
              </div>

              <div className="rounded-2xl border border-white/15 bg-[#0b0e18] p-4 shadow-lg">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Extractions</span>
                  <Search className="h-4 w-4 text-cyan-400" />
                </div>
                <p className="mt-2 text-2xl font-extrabold text-white">
                  {kpis.totalExtractions.toLocaleString()}
                </p>
                <p className="mt-1.5 text-[11px] text-emerald-300">
                  {kpis.extractionSuccessRate}% success rate
                </p>
              </div>

              <div
                onClick={() => setActiveTab("downloads")}
                className="cursor-pointer rounded-2xl border border-white/15 bg-[#0b0e18] p-4 shadow-lg transition hover:border-emerald-400/50"
              >
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Downloads</span>
                  <Download className="h-4 w-4 text-emerald-400" />
                </div>
                <p className="mt-2 text-2xl font-extrabold text-white">
                  {kpis.totalDownloads.toLocaleString()}
                </p>
                <p className="mt-1.5 text-[11px] text-emerald-300">
                  {kpis.videoDownloads} MP4 • {kpis.audioDownloads} Audio →
                </p>
              </div>

              <div className="rounded-2xl border border-white/15 bg-[#0b0e18] p-4 shadow-lg">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Bandwidth Served</span>
                  <HardDrive className="h-4 w-4 text-indigo-400" />
                </div>
                <p className="mt-2 text-2xl font-extrabold text-white">
                  {kpis.totalBandwidthBytes > 0
                    ? formatBytes(kpis.totalBandwidthBytes)
                    : "0 B"}
                </p>
                <p className="mt-1.5 text-[11px] text-cyan-300">
                  {kpis.conversionRate}% visit → download
                </p>
              </div>

              <div className="rounded-2xl border border-white/15 bg-[#0b0e18] p-4 shadow-lg">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Avg Extract Time</span>
                  <Zap className="h-4 w-4 text-amber-400" />
                </div>
                <p className="mt-2 text-2xl font-extrabold text-white">
                  {kpis.avgExtractLatencyMs > 0
                    ? `${(kpis.avgExtractLatencyMs / 1000).toFixed(1)}s`
                    : "—"}
                </p>
                <p className="mt-1.5 text-[11px] text-slate-300">
                  {kpis.avgExtractLatencyMs > 0
                    ? `${kpis.avgExtractLatencyMs} ms avg`
                    : "No samples yet"}
                </p>
              </div>

              <div
                onClick={() => setActiveTab("errors")}
                className="cursor-pointer rounded-2xl border border-white/15 bg-[#0b0e18] p-4 shadow-lg transition hover:border-rose-400/50"
              >
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Errors ({days}d)</span>
                  <AlertTriangle className="h-4 w-4 text-rose-400" />
                </div>
                <p className="mt-2 text-2xl font-extrabold text-white">
                  {kpis.totalErrors.toLocaleString()}
                </p>
                <p className="mt-1.5 text-[11px] text-rose-300">
                  View error diagnostics →
                </p>
              </div>
            </div>

            {/* Daily Trend Chart + Conversion Funnel */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="rounded-2xl border border-white/15 bg-[#0b0e18] p-5 shadow-lg lg:col-span-8">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-white">
                      Daily Traffic, Extractions &amp; Downloads
                    </h2>
                    <p className="text-xs text-slate-400">
                      Last {days} days activity timeline (UTC)
                    </p>
                  </div>
                  <div className="flex items-center gap-4 text-[11px] font-semibold">
                    <span className="flex items-center gap-1.5 text-violet-300">
                      <span className="h-2.5 w-2.5 rounded-sm bg-violet-500" />
                      Visits
                    </span>
                    <span className="flex items-center gap-1.5 text-cyan-300">
                      <span className="h-2.5 w-2.5 rounded-sm bg-cyan-400" />
                      Extractions
                    </span>
                    <span className="flex items-center gap-1.5 text-emerald-300">
                      <span className="h-2.5 w-2.5 rounded-sm bg-emerald-400" />
                      Downloads
                    </span>
                  </div>
                </div>

                <div className="mt-5 flex h-52 items-end gap-1 overflow-x-auto border-b border-white/10 pb-2 pt-4">
                  {analytics.dailySeries.map((day) => {
                    const vH = Math.max(
                      day.visits > 0 ? 6 : 1,
                      Math.round((day.visits / chartMax) * 165)
                    );
                    const eH = Math.max(
                      day.extractions > 0 ? 6 : 1,
                      Math.round((day.extractions / chartMax) * 165)
                    );
                    const dH = Math.max(
                      day.downloads > 0 ? 6 : 1,
                      Math.round((day.downloads / chartMax) * 165)
                    );
                    return (
                      <div
                        key={day.date}
                        title={`${day.date}\nVisits: ${day.visits}\nExtractions: ${day.extractions}\nDownloads: ${day.downloads}\nBandwidth: ${
                          day.bandwidthBytes > 0
                            ? formatBytes(day.bandwidthBytes)
                            : "0 B"
                        }`}
                        className="group flex min-w-[14px] flex-1 flex-col items-center justify-end"
                      >
                        <div className="flex w-full items-end justify-center gap-[2px]">
                          <div
                            style={{ height: `${vH}px` }}
                            className="w-1.5 rounded-t bg-violet-500/85 transition group-hover:bg-violet-400"
                          />
                          <div
                            style={{ height: `${eH}px` }}
                            className="w-1.5 rounded-t bg-cyan-400/85 transition group-hover:bg-cyan-300"
                          />
                          <div
                            style={{ height: `${dH}px` }}
                            className="w-1.5 rounded-t bg-emerald-400/85 transition group-hover:bg-emerald-300"
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-2 flex justify-between text-[10px] text-slate-400">
                  <span>{analytics.dailySeries[0]?.date}</span>
                  <span>
                    {
                      analytics.dailySeries[
                        Math.floor(analytics.dailySeries.length / 2)
                      ]?.date
                    }
                  </span>
                  <span>
                    {
                      analytics.dailySeries[analytics.dailySeries.length - 1]
                        ?.date
                    }
                  </span>
                </div>
              </div>

              {/* Conversion Funnel & Platform Share */}
              <div className="rounded-2xl border border-white/15 bg-[#0b0e18] p-5 shadow-lg lg:col-span-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold text-white">
                    Conversion Funnel
                  </h2>
                  <TrendingUp className="h-4 w-4 text-emerald-400" />
                </div>
                <p className="mt-0.5 text-xs text-slate-400">
                  Visitor journey from landing to media save
                </p>

                <div className="mt-5 space-y-4">
                  {[
                    {
                      label: "1. Page Visits",
                      value: kpis.totalVisits,
                      pct: 100,
                      bar: "bg-violet-500",
                    },
                    {
                      label: "2. Media Extractions",
                      value: kpis.totalExtractions,
                      pct:
                        kpis.totalVisits > 0
                          ? Math.min(
                              100,
                              Math.round(
                                (kpis.totalExtractions / kpis.totalVisits) * 100
                              )
                            )
                          : kpis.totalExtractions > 0
                          ? 100
                          : 0,
                      bar: "bg-cyan-400",
                    },
                    {
                      label: "3. Completed Downloads",
                      value: kpis.totalDownloads,
                      pct:
                        Math.max(kpis.totalVisits, kpis.totalExtractions) > 0
                          ? Math.min(
                              100,
                              Math.round(
                                (kpis.totalDownloads /
                                  Math.max(
                                    kpis.totalVisits,
                                    kpis.totalExtractions
                                  )) *
                                  100
                              )
                            )
                          : 0,
                      bar: "bg-emerald-400",
                    },
                  ].map((step) => (
                    <div key={step.label}>
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-200">
                          {step.label}
                        </span>
                        <span className="font-bold text-white">
                          {step.value.toLocaleString()}{" "}
                          <span className="text-slate-400">({step.pct}%)</span>
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          style={{ width: `${Math.max(step.pct, 2)}%` }}
                          className={`h-full rounded-full ${step.bar}`}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-6 border-t border-white/10 pt-4">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Top Platforms Used
                  </h3>
                  {analytics.platforms.length === 0 ? (
                    <p className="mt-3 text-xs text-slate-500">
                      No media extractions recorded in this window yet.
                    </p>
                  ) : (
                    <div className="mt-3 space-y-2">
                      {analytics.platforms.slice(0, 5).map((p) => {
                        const meta =
                          PLATFORMS[p.platformId as PlatformId] ||
                          PLATFORMS.universal;
                        return (
                          <div
                            key={p.platformId}
                            className="flex items-center justify-between rounded-xl bg-[#060811] px-3 py-2 text-xs"
                          >
                            <span className="flex items-center gap-2 font-semibold text-white">
                              <span style={{ color: meta.color }}>
                                <PlatformIcon
                                  platform={meta.id}
                                  className="h-3.5 w-3.5"
                                />
                              </span>
                              <span>{meta.name}</span>
                            </span>
                            <span className="text-[11px] text-slate-300">
                              <strong className="text-cyan-200">
                                {p.extractions}
                              </strong>{" "}
                              ext •{" "}
                              <strong className="text-emerald-300">
                                {p.downloads}
                              </strong>{" "}
                              dl
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Audience Breakdown */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-white/15 bg-[#0b0e18] p-4">
                <div className="flex items-center justify-between text-xs font-bold text-white">
                  <span>Visitor Countries</span>
                  <Globe className="h-4 w-4 text-cyan-400" />
                </div>
                <div className="mt-3 space-y-2">
                  {analytics.countries.length === 0 ? (
                    <p className="text-xs text-slate-500">No visit data yet</p>
                  ) : (
                    analytics.countries.slice(0, 6).map((c) => (
                      <div
                        key={c.country}
                        className="flex items-center justify-between text-xs"
                      >
                        <span className="font-semibold text-slate-200">
                          {c.country}
                        </span>
                        <span className="rounded-md bg-white/10 px-2 py-0.5 font-mono text-[11px] text-white">
                          {c.count}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-white/15 bg-[#0b0e18] p-4">
                <div className="flex items-center justify-between text-xs font-bold text-white">
                  <span>Devices &amp; OS</span>
                  <Smartphone className="h-4 w-4 text-violet-400" />
                </div>
                <div className="mt-3 space-y-2">
                  {analytics.devices.length === 0 ? (
                    <p className="text-xs text-slate-500">No device data yet</p>
                  ) : (
                    analytics.devices.map((d) => (
                      <div
                        key={d.name}
                        className="flex items-center justify-between text-xs"
                      >
                        <span className="flex items-center gap-1.5 text-slate-200">
                          {d.name === "Mobile" ? (
                            <Smartphone className="h-3.5 w-3.5 text-cyan-300" />
                          ) : (
                            <Laptop className="h-3.5 w-3.5 text-violet-300" />
                          )}
                          <span>{d.name}</span>
                        </span>
                        <span className="rounded-md bg-white/10 px-2 py-0.5 font-mono text-[11px] text-white">
                          {d.count}
                        </span>
                      </div>
                    ))
                  )}
                  {analytics.operatingSystems.slice(0, 3).map((os) => (
                    <div
                      key={`os-${os.name}`}
                      className="flex items-center justify-between border-t border-white/5 pt-1.5 text-[11px] text-slate-400"
                    >
                      <span>OS: {os.name}</span>
                      <span className="font-mono text-slate-200">
                        {os.count}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-white/15 bg-[#0b0e18] p-4">
                <div className="flex items-center justify-between text-xs font-bold text-white">
                  <span>Browsers</span>
                  <Laptop className="h-4 w-4 text-emerald-400" />
                </div>
                <div className="mt-3 space-y-2">
                  {analytics.browsers.length === 0 ? (
                    <p className="text-xs text-slate-500">No browser data yet</p>
                  ) : (
                    analytics.browsers.map((b) => (
                      <div
                        key={b.name}
                        className="flex items-center justify-between text-xs"
                      >
                        <span className="text-slate-200">{b.name}</span>
                        <span className="rounded-md bg-white/10 px-2 py-0.5 font-mono text-[11px] text-white">
                          {b.count}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-white/15 bg-[#0b0e18] p-4">
                <div className="flex items-center justify-between text-xs font-bold text-white">
                  <span>Top Traffic Sources</span>
                  <ArrowUpRight className="h-4 w-4 text-amber-400" />
                </div>
                <div className="mt-3 space-y-2">
                  {analytics.referrers.length === 0 ? (
                    <p className="text-xs text-slate-500">No referrer data yet</p>
                  ) : (
                    analytics.referrers.map((r) => (
                      <div
                        key={r.name}
                        className="flex items-center justify-between text-xs"
                      >
                        <span className="truncate pr-2 text-slate-200">
                          {r.name}
                        </span>
                        <span className="rounded-md bg-white/10 px-2 py-0.5 font-mono text-[11px] text-white">
                          {r.count}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>

            {/* Top Downloaded Media */}
            <div className="rounded-2xl border border-white/15 bg-[#0b0e18] p-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-white">
                    Top Extracted &amp; Downloaded Media
                  </h2>
                  <p className="text-xs text-slate-400">
                    Most requested URLs across visitors in the last {days} days
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab("downloads")}
                  className="text-xs font-bold text-violet-300 hover:text-white"
                >
                  Open Full Download History →
                </button>
              </div>

              {analytics.topMedia.length === 0 ? (
                <p className="mt-4 text-xs text-slate-500">
                  No media downloads recorded yet.
                </p>
              ) : (
                <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                  {analytics.topMedia.map((item) => {
                    const p =
                      PLATFORMS[item.platformId as PlatformId] ||
                      PLATFORMS.universal;
                    return (
                      <div
                        key={item.url}
                        className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#060811] p-3"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span style={{ color: p.color }}>
                              <PlatformIcon
                                platform={p.id}
                                className="h-3.5 w-3.5"
                              />
                            </span>
                            <a
                              href={item.url}
                              target="_blank"
                              rel="noreferrer"
                              className="truncate text-xs font-bold text-white hover:text-violet-300 hover:underline"
                            >
                              {item.title}
                            </a>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                            <span>{p.name}</span>
                            <span>•</span>
                            <span className="text-cyan-300">
                              {item.extractions} extracts
                            </span>
                            <span>•</span>
                            <span className="text-emerald-300">
                              {item.downloads} downloads
                            </span>
                            {item.totalBytes > 0 && (
                              <>
                                <span>•</span>
                                <span>{formatBytes(item.totalBytes)}</span>
                              </>
                            )}
                          </div>
                        </div>
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noreferrer"
                          aria-label="Open media URL"
                          className="rounded-lg border border-white/15 p-2 text-slate-300 hover:text-white"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: MONGODB DOWNLOAD HISTORY (OBSERVE + DIRECT DOWNLOAD) */}
        {activeTab === "downloads" && analytics && (
          <div className="space-y-4">
            {/* Search & Filter Bar */}
            <div className="flex flex-col gap-3 rounded-2xl border border-white/15 bg-[#0b0e18] p-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search downloaded media by title, uploader, URL, quality, country..."
                  className="w-full rounded-xl border border-white/15 bg-[#060811] py-2.5 pr-4 pl-10 text-xs text-white placeholder-slate-500 focus:border-violet-400 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filter downloads by platform"
                  value={platformFilter}
                  onChange={(e) => setPlatformFilter(e.target.value)}
                  className="rounded-xl border border-white/15 bg-[#060811] px-3 py-2 text-xs font-semibold text-white focus:outline-none"
                >
                  <option value="all">All Platforms</option>
                  {Object.values(PLATFORMS)
                    .filter((p) => p.id !== "universal")
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                </select>

                {confirmClear !== "downloads" ? (
                  <button
                    type="button"
                    disabled={!analytics.downloadHistory.length}
                    onClick={() => setConfirmClear("downloads")}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/30 bg-rose-950/60 px-3 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-900 disabled:opacity-40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Clear Download History</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={clearingLogs}
                      onClick={() => handleClearLogs("downloads")}
                      className="rounded-xl bg-rose-600 px-3 py-2 text-xs font-bold text-white hover:bg-rose-500"
                    >
                      {clearingLogs ? "Clearing..." : "Confirm Clear"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClear(null)}
                      className="rounded-xl border border-white/15 px-2.5 py-2 text-xs text-slate-300 hover:text-white"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>

            {adminDownloadNotice && (
              <div
                className={`flex items-center justify-between rounded-2xl border p-3.5 text-xs ${
                  adminDownloadNotice.type === "success"
                    ? "border-emerald-400/40 bg-emerald-950/70 text-emerald-100"
                    : "border-rose-400/40 bg-rose-950/70 text-rose-100"
                }`}
              >
                <span>{adminDownloadNotice.text}</span>
                <button
                  type="button"
                  onClick={() => setAdminDownloadNotice(null)}
                  className="font-bold text-white hover:underline"
                >
                  Dismiss
                </button>
              </div>
            )}

            {/* Download History Cards Grid */}
            {analytics.downloadHistory.length === 0 ? (
              <div className="rounded-2xl border border-white/15 bg-[#0b0e18] py-14 text-center">
                <Film className="mx-auto h-9 w-9 text-slate-500" />
                <p className="mt-3 text-sm font-bold text-white">
                  No Download History Stored Yet
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Every video or audio downloaded by visitors is saved into
                  MongoDB (<code className="text-cyan-200">download_history</code>
                  ) and appears here with a 1-click Download button.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                {analytics.downloadHistory.map((item) => {
                  const p =
                    PLATFORMS[item.platformId] || PLATFORMS.universal;
                  const thumbSrc = item.thumbnail
                    ? `/api/proxy-image?url=${encodeURIComponent(item.thumbnail)}`
                    : null;
                  const primaryKey = `${item.id}-${item.mode}`;
                  const altAudioKey = `${item.id}-audio`;
                  const isDownloadingPrimary =
                    adminDownloadingKey === primaryKey;
                  const isDownloadingAltAudio =
                    adminDownloadingKey === altAudioKey;

                  return (
                    <article
                      key={item.id}
                      className="flex flex-col justify-between rounded-2xl border border-white/15 bg-[#0b0e18] p-4 shadow-lg transition hover:border-violet-400/40"
                    >
                      <div>
                        {/* Thumbnail Preview */}
                        <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-white/10 bg-[#060811]">
                          {thumbSrc ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={thumbSrc}
                              alt={item.title}
                              loading="lazy"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-slate-500">
                              <Film className="h-8 w-8" />
                            </div>
                          )}

                          <span className="absolute top-2.5 left-2.5 flex items-center gap-1.5 rounded-lg bg-black/85 px-2.5 py-1 text-[11px] font-bold text-white">
                            <span style={{ color: p.color }}>
                              <PlatformIcon
                                platform={p.id}
                                className="h-3.5 w-3.5"
                              />
                            </span>
                            <span>{p.shortName}</span>
                          </span>

                          <span
                            className={`absolute top-2.5 right-2.5 rounded-lg px-2 py-0.5 text-[10px] font-extrabold uppercase ${
                              item.mode === "audio"
                                ? "bg-sky-700 text-white"
                                : "bg-violet-700 text-white"
                            }`}
                          >
                            {item.qualityLabel}
                          </span>

                          {item.mediaDuration && (
                            <span className="absolute right-2.5 bottom-2.5 rounded-md bg-black/85 px-2 py-0.5 font-mono text-[11px] font-semibold text-white">
                              {formatDuration(item.mediaDuration)}
                            </span>
                          )}
                        </div>

                        {/* Metadata */}
                        <div className="mt-3">
                          <a
                            href={item.url}
                            target="_blank"
                            rel="noreferrer"
                            className="line-clamp-2 text-sm font-bold text-white hover:text-violet-300 hover:underline"
                          >
                            {item.title}
                          </a>

                          {item.uploader && (
                            <p className="mt-1 truncate text-xs font-semibold text-violet-200">
                              By {item.uploader}
                            </p>
                          )}

                          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-400">
                            <span className="font-semibold uppercase text-emerald-300">
                              {item.ext} • {formatBytes(item.filesize)}
                            </span>
                            <span>•</span>
                            <span>{formatRelativeTime(item.timestamp)}</span>
                            <span>•</span>
                            <span>
                              {item.country}
                              {item.city ? ` (${item.city})` : ""} •{" "}
                              {item.device}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Actions: Download Same Format / Download MP3 / Source / Delete */}
                      <div className="mt-4 flex items-center gap-2 border-t border-white/10 pt-3">
                        <button
                          type="button"
                          disabled={Boolean(adminDownloadingKey)}
                          onClick={() => handleAdminDownloadItem(item)}
                          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-700 via-indigo-700 to-blue-700 px-3 py-2 text-xs font-bold text-white shadow transition hover:brightness-110 disabled:opacity-50"
                        >
                          {isDownloadingPrimary ? (
                            <>
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              <span>Downloading...</span>
                            </>
                          ) : (
                            <>
                              <Download className="h-3.5 w-3.5" />
                              <span>Download {item.ext.toUpperCase()}</span>
                            </>
                          )}
                        </button>

                        {item.mode === "video" && (
                          <button
                            type="button"
                            disabled={Boolean(adminDownloadingKey)}
                            onClick={() =>
                              handleAdminDownloadItem(item, "audio")
                            }
                            title="Download 320kbps MP3 Audio"
                            className="inline-flex items-center gap-1 rounded-xl border border-cyan-400/35 bg-cyan-950/60 px-2.5 py-2 text-xs font-bold text-cyan-200 transition hover:bg-cyan-900 disabled:opacity-50"
                          >
                            {isDownloadingAltAudio ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Headphones className="h-3.5 w-3.5" />
                            )}
                            <span>MP3</span>
                          </button>
                        )}

                        <a
                          href={item.url}
                          target="_blank"
                          rel="noreferrer"
                          title="Open original source URL"
                          className="rounded-xl border border-white/15 p-2 text-slate-300 hover:text-white"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>

                        <button
                          type="button"
                          onClick={() => handleDeleteHistoryItem(item.id)}
                          title="Delete from download history"
                          className="rounded-xl border border-rose-400/25 bg-rose-950/40 p-2 text-rose-300 hover:bg-rose-900"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: ALL TELEMETRY LOGS */}
        {activeTab === "crm" && analytics && (
          <div className="space-y-4">
            <div className="flex flex-col gap-3 rounded-2xl border border-white/15 bg-[#0b0e18] p-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search URL, video title, country, quality, IP, error..."
                  className="w-full rounded-xl border border-white/15 bg-[#060811] py-2.5 pr-4 pl-10 text-xs text-white placeholder-slate-500 focus:border-violet-400 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filter by event type"
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                  className="rounded-xl border border-white/15 bg-[#060811] px-3 py-2 text-xs font-semibold text-white focus:outline-none"
                >
                  <option value="all">All Event Types</option>
                  <option value="visit">Visits Only</option>
                  <option value="extract">Extractions Only</option>
                  <option value="download">Downloads Only</option>
                </select>

                <select
                  aria-label="Filter by status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded-xl border border-white/15 bg-[#060811] px-3 py-2 text-xs font-semibold text-white focus:outline-none"
                >
                  <option value="all">All Statuses</option>
                  <option value="success">Success</option>
                  <option value="error">Errors</option>
                </select>

                <select
                  aria-label="Filter by platform"
                  value={platformFilter}
                  onChange={(e) => setPlatformFilter(e.target.value)}
                  className="rounded-xl border border-white/15 bg-[#060811] px-3 py-2 text-xs font-semibold text-white focus:outline-none"
                >
                  <option value="all">All Platforms</option>
                  {Object.values(PLATFORMS)
                    .filter((p) => p.id !== "universal")
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                </select>

                {confirmClear !== "events" ? (
                  <button
                    type="button"
                    onClick={() => setConfirmClear("events")}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/30 bg-rose-950/60 px-3 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-900"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Clear Event Logs</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={clearingLogs}
                      onClick={() => handleClearLogs("events")}
                      className="rounded-xl bg-rose-600 px-3 py-2 text-xs font-bold text-white hover:bg-rose-500"
                    >
                      {clearingLogs ? "Clearing..." : "Confirm Clear"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClear(null)}
                      className="rounded-xl border border-white/15 px-2.5 py-2 text-xs text-slate-300 hover:text-white"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-white/15 bg-[#0b0e18] shadow-xl">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-white/10 bg-[#060811] text-[11px] uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="px-4 py-3">Time</th>
                      <th className="px-4 py-3">Event</th>
                      <th className="px-4 py-3">Visitor / Geo</th>
                      <th className="px-4 py-3">Media / Target</th>
                      <th className="px-4 py-3">Format &amp; Size</th>
                      <th className="px-4 py-3">Speed</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {analytics.recentEvents.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-4 py-10 text-center text-slate-400"
                        >
                          No matching telemetry records found in MongoDB.
                        </td>
                      </tr>
                    ) : (
                      analytics.recentEvents.map((ev) => {
                        const p = ev.platformId
                          ? PLATFORMS[ev.platformId] || PLATFORMS.universal
                          : null;
                        return (
                          <tr
                            key={ev.id}
                            className="transition hover:bg-white/[0.02]"
                          >
                            <td className="whitespace-nowrap px-4 py-3 text-slate-300">
                              <div className="font-semibold text-white">
                                {formatRelativeTime(ev.timestamp)}
                              </div>
                              <div className="text-[10px] text-slate-500">
                                {new Date(ev.timestamp).toLocaleString()}
                              </div>
                            </td>

                            <td className="whitespace-nowrap px-4 py-3">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                                    ev.type === "download"
                                      ? "border border-emerald-400/30 bg-emerald-950 text-emerald-300"
                                      : ev.type === "extract"
                                      ? "border border-cyan-400/30 bg-cyan-950 text-cyan-200"
                                      : "border border-violet-400/30 bg-violet-950 text-violet-200"
                                  }`}
                                >
                                  {ev.type}
                                </span>
                                {ev.status === "error" && (
                                  <span className="rounded-md border border-rose-400/40 bg-rose-950 px-1.5 py-0.5 text-[10px] font-bold text-rose-200">
                                    ERR
                                  </span>
                                )}
                              </div>
                            </td>

                            <td className="whitespace-nowrap px-4 py-3">
                              <div className="font-semibold text-white">
                                {ev.country}
                                {ev.city ? ` • ${ev.city}` : ""}
                              </div>
                              <div className="text-[11px] text-slate-400">
                                {ev.device} • {ev.browser} ({ev.os}) •{" "}
                                <span className="font-mono">{ev.ipMasked}</span>
                              </div>
                            </td>

                            <td className="max-w-xs px-4 py-3">
                              {ev.url ? (
                                <div>
                                  <div className="flex items-center gap-1.5">
                                    {p && (
                                      <span style={{ color: p.color }}>
                                        <PlatformIcon
                                          platform={p.id}
                                          className="h-3.5 w-3.5 shrink-0"
                                        />
                                      </span>
                                    )}
                                    <a
                                      href={ev.url}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="truncate font-semibold text-white hover:text-violet-300 hover:underline"
                                    >
                                      {ev.title || ev.url}
                                    </a>
                                  </div>
                                  {ev.errorMessage ? (
                                    <p className="mt-1 line-clamp-2 text-[11px] text-rose-300">
                                      {ev.errorMessage}
                                    </p>
                                  ) : (
                                    <p className="truncate text-[10px] text-slate-500">
                                      {ev.url}
                                    </p>
                                  )}
                                </div>
                              ) : (
                                <div>
                                  <span className="font-mono text-slate-200">
                                    {ev.path}
                                  </span>
                                  <div className="text-[10px] text-slate-400">
                                    Ref: {ev.referrer}
                                  </div>
                                </div>
                              )}
                            </td>

                            <td className="whitespace-nowrap px-4 py-3 text-slate-300">
                              {ev.qualityLabel || ev.ext ? (
                                <div>
                                  <span className="font-semibold text-white">
                                    {ev.qualityLabel || ev.ext?.toUpperCase()}
                                  </span>
                                  {ev.filesize ? (
                                    <div className="text-[11px] text-emerald-300">
                                      {formatBytes(ev.filesize)}
                                    </div>
                                  ) : null}
                                </div>
                              ) : (
                                <span className="text-slate-500">—</span>
                              )}
                            </td>

                            <td className="whitespace-nowrap px-4 py-3 font-mono text-slate-300">
                              {ev.durationMs ? (
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="h-3 w-3 text-slate-400" />
                                  {ev.durationMs}ms
                                </span>
                              ) : (
                                "—"
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: ERROR MONITOR */}
        {activeTab === "errors" && analytics && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-white/15 bg-[#0b0e18] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-white">
                    Extraction &amp; Download Error Monitor
                  </h2>
                  <p className="text-xs text-slate-400">
                    Inspect failed media URLs and test fixes directly in the
                    Engine Manager
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab("engine")}
                  className="rounded-xl border border-violet-400/40 bg-violet-950/70 px-3.5 py-2 text-xs font-bold text-violet-200 hover:bg-violet-900"
                >
                  Open Cookie &amp; Engine Manager →
                </button>
              </div>

              {analytics.recentErrors.length === 0 ? (
                <div className="mt-6 flex flex-col items-center justify-center rounded-2xl border border-emerald-400/20 bg-emerald-950/20 py-10 text-center">
                  <CheckCircle2 className="h-8 w-8 text-emerald-400" />
                  <p className="mt-2 text-sm font-bold text-white">
                    Zero Errors Logged
                  </p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    All recent extractions and downloads succeeded cleanly.
                  </p>
                </div>
              ) : (
                <div className="mt-5 space-y-3">
                  {analytics.recentErrors.map((err) => {
                    const p = err.platformId
                      ? PLATFORMS[err.platformId] || PLATFORMS.universal
                      : PLATFORMS.universal;
                    return (
                      <div
                        key={err.id}
                        className="rounded-2xl border border-rose-500/30 bg-[#060811] p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="rounded-md border border-rose-400/40 bg-rose-950 px-2 py-0.5 text-[10px] font-bold uppercase text-rose-200">
                              {err.type} failed
                            </span>
                            <span className="flex items-center gap-1 text-xs font-bold text-white">
                              <span style={{ color: p.color }}>
                                <PlatformIcon
                                  platform={p.id}
                                  className="h-3.5 w-3.5"
                                />
                              </span>
                              <span>{p.name}</span>
                            </span>
                            <span className="text-xs text-slate-400">
                              • {formatRelativeTime(err.timestamp)} •{" "}
                              {err.country} ({err.device})
                            </span>
                          </div>

                          {err.url && (
                            <button
                              type="button"
                              onClick={() => {
                                setTestUrl(err.url!);
                                setActiveTab("engine");
                                handleRunTest(err.url!);
                              }}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1 text-xs font-semibold text-white hover:bg-violet-700"
                            >
                              <Play className="h-3 w-3" />
                              <span>Re-Test URL</span>
                            </button>
                          )}
                        </div>

                        {err.url && (
                          <a
                            href={err.url}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-2 block truncate font-mono text-xs text-violet-300 hover:underline"
                          >
                            {err.url}
                          </a>
                        )}

                        <p className="mt-2 rounded-xl border border-rose-500/20 bg-rose-950/40 p-2.5 font-mono text-xs text-rose-200">
                          {err.errorMessage || "Unknown extraction error"}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 5: ENGINE & COOKIE MANAGER */}
        {activeTab === "engine" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-white/15 bg-[#0b0e18] p-4">
                <p className="text-xs text-slate-400">yt-dlp Engine</p>
                <p className="mt-1.5 text-base font-extrabold text-white">
                  {settingsData?.engine.ytDlpInstalled
                    ? `v${settingsData.engine.ytDlpVersion}`
                    : "Not Installed"}
                </p>
                <p className="mt-1 text-[11px] text-emerald-300">
                  {settingsData?.engine.ready
                    ? "Binary verified & ready"
                    : "Initializing on first request"}
                </p>
              </div>

              <div className="rounded-2xl border border-white/15 bg-[#0b0e18] p-4">
                <p className="text-xs text-slate-400">FFmpeg Audio/4K Muxer</p>
                <p className="mt-1.5 text-base font-extrabold text-white">
                  {settingsData?.engine.ffmpegInstalled
                    ? "Active (ffmpeg-static)"
                    : "Missing"}
                </p>
                <p className="mt-1 text-[11px] text-cyan-300">
                  1080p/4K video+audio merge &amp; 320k MP3
                </p>
              </div>

              <div className="rounded-2xl border border-white/15 bg-[#0b0e18] p-4">
                <p className="text-xs text-slate-400">Active Cookie Source</p>
                <p className="mt-1.5 text-base font-extrabold text-white">
                  {settingsData?.engine.cookiesConfigured
                    ? settingsData.engine.authSource?.toUpperCase()
                    : "Unauthenticated"}
                </p>
                <p className="mt-1 text-[11px] text-slate-300">
                  {settingsData?.dynamicSettings.hasCookies ? (
                    <>
                      {settingsData.dynamicSettings.cookieRows} rows •{" "}
                      <span
                        className={
                          settingsData.dynamicSettings.hasYouTubeLoginTokens
                            ? "text-emerald-300"
                            : "text-amber-300"
                        }
                      >
                        {settingsData.dynamicSettings.hasYouTubeLoginTokens
                          ? "YT login tokens present"
                          : "Missing YT login tokens"}
                      </span>
                    </>
                  ) : (
                    "Upload cookies below for YouTube"
                  )}
                </p>
              </div>

              <div className="rounded-2xl border border-white/15 bg-[#0b0e18] p-4">
                <p className="text-xs text-slate-400">MongoDB Database</p>
                <p className="mt-1.5 text-base font-extrabold text-white">
                  {storage?.mongoConnected
                    ? `Connected (${storage.databaseName})`
                    : "Disconnected"}
                </p>
                <p className="mt-1 text-[11px] text-slate-300">
                  {storage?.mongoConnected
                    ? `${storage.totalDownloadHistoryCount} saved downloads`
                    : "Configure MONGODB_URI"}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="rounded-2xl border border-white/15 bg-[#0b0e18] p-5 shadow-lg lg:col-span-7">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-white">
                      MongoDB Cookie &amp; Proxy Manager
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Saves directly to MongoDB (
                      <code className="text-cyan-200">admin_settings</code>) so
                      Vercel updates immediately without redeploying.
                    </p>
                  </div>

                  <div>
                    <input
                      ref={cookieFileRef}
                      type="file"
                      accept=".txt,.json,text/plain,application/json"
                      onChange={handleCookieFileUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => cookieFileRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-violet-400/40 bg-violet-950/80 px-3.5 py-2 text-xs font-bold text-violet-200 hover:bg-violet-900"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>Load cookies.txt / .json</span>
                    </button>
                  </div>
                </div>

                {settingsFeedback && (
                  <div
                    className={`mt-4 rounded-xl border p-3 text-xs ${
                      settingsFeedback.type === "success"
                        ? "border-emerald-400/40 bg-emerald-950/60 text-emerald-100"
                        : "border-rose-400/40 bg-rose-950/60 text-rose-100"
                    }`}
                  >
                    {settingsFeedback.text}
                  </div>
                )}

                <div className="mt-4">
                  <label
                    htmlFor="admin-cookies-input"
                    className="block text-xs font-semibold text-slate-200"
                  >
                    Replace Server Cookies (Netscape cookies.txt or JSON export)
                  </label>
                  <textarea
                    id="admin-cookies-input"
                    rows={6}
                    value={cookiesDraft}
                    onChange={(e) => setCookiesDraft(e.target.value)}
                    placeholder={
                      settingsData?.dynamicSettings.hasCookies
                        ? `# ${settingsData.dynamicSettings.cookieRows} cookie rows currently stored in MongoDB.\n# Paste new cookies.txt content here to overwrite...`
                        : "# Netscape HTTP Cookie File\n.youtube.com\tTRUE\t/\tTRUE\t1893456000\tSID\t..."
                    }
                    className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#060811] p-3 font-mono text-xs text-slate-200 placeholder-slate-500 focus:border-violet-400 focus:outline-none"
                  />
                </div>

                <div className="mt-4">
                  <label
                    htmlFor="admin-proxy-input"
                    className="block text-xs font-semibold text-slate-200"
                  >
                    Optional Outbound Proxy URL (for cloud datacenter IPs)
                  </label>
                  <input
                    id="admin-proxy-input"
                    type="text"
                    value={proxyDraft}
                    onChange={(e) => setProxyDraft(e.target.value)}
                    placeholder="http://user:pass@proxy-host:port or socks5://..."
                    className="mt-1.5 w-full rounded-xl border border-white/15 bg-[#060811] px-3.5 py-2.5 font-mono text-xs text-slate-200 placeholder-slate-500 focus:border-violet-400 focus:outline-none"
                  />
                </div>

                {/* Anti-Rotation Export Guide */}
                <div className="mt-4 rounded-xl border border-amber-400/25 bg-amber-950/25 p-3.5 text-[11px] leading-relaxed text-amber-100/90">
                  <p className="font-bold text-amber-200">
                    Important — Prevent YouTube Cookie Rotation:
                  </p>
                  <ol className="mt-1.5 list-decimal space-y-0.5 pl-4 text-slate-200">
                    <li>
                      Open a fresh <strong>Incognito / Private</strong> window
                      (enable your cookie exporter extension in Incognito).
                    </li>
                    <li>
                      Sign in to a dedicated/spare YouTube account (do{" "}
                      <strong>not</strong> use an account open in your normal
                      browser, or YouTube will rotate tokens within seconds).
                    </li>
                    <li>
                      In that same Incognito tab, open{" "}
                      <code className="rounded bg-black/40 px-1 py-0.5 text-cyan-200">
                        https://www.youtube.com/robots.txt
                      </code>
                      .
                    </li>
                    <li>
                      Export <code className="text-cyan-200">cookies.txt</code>{" "}
                      immediately, then{" "}
                      <strong>close the Incognito window right away</strong>{" "}
                      before uploading here.
                    </li>
                  </ol>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
                  <div className="text-[11px] text-slate-400">
                    {settingsData?.dynamicSettings.updatedAt ? (
                      <span>
                        Last updated:{" "}
                        {new Date(
                          settingsData.dynamicSettings.updatedAt
                        ).toLocaleString()}
                      </span>
                    ) : (
                      <span>No dynamic settings saved yet</span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {settingsData?.dynamicSettings.hasCookies && (
                      <button
                        type="button"
                        disabled={savingSettings}
                        onClick={() => handleSaveSettings(true)}
                        className="rounded-xl border border-rose-400/30 bg-rose-950/60 px-3.5 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-900 disabled:opacity-50"
                      >
                        Clear Stored Cookies
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={savingSettings || !storage?.mongoConnected}
                      onClick={() => handleSaveSettings(false)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-700 via-indigo-700 to-blue-700 px-5 py-2.5 text-xs font-bold text-white shadow-lg hover:brightness-110 disabled:opacity-50"
                    >
                      {savingSettings ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <ShieldCheck className="h-3.5 w-3.5" />
                      )}
                      <span>Save Engine Config</span>
                    </button>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-white/15 bg-[#0b0e18] p-5 shadow-lg lg:col-span-5">
                <h2 className="text-base font-bold text-white">
                  Live Extraction Diagnostic Tester
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">
                  Verify YouTube, Instagram, TikTok, or Facebook extraction with
                  your active server credentials.
                </p>

                <div className="mt-4 space-y-3">
                  <input
                    type="url"
                    value={testUrl}
                    onChange={(e) => setTestUrl(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="w-full rounded-xl border border-white/15 bg-[#060811] px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:border-violet-400 focus:outline-none"
                  />

                  <button
                    type="button"
                    disabled={testingUrl || !testUrl.trim()}
                    onClick={() => handleRunTest()}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-cyan-400/40 bg-cyan-950/80 px-4 py-2.5 text-xs font-bold text-cyan-100 transition hover:bg-cyan-900 disabled:opacity-50"
                  >
                    {testingUrl ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>Running yt-dlp Diagnostic...</span>
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5 fill-current" />
                        <span>Run Live Extraction Test</span>
                      </>
                    )}
                  </button>
                </div>

                {testResult && (
                  <div
                    className={`mt-4 rounded-2xl border p-4 text-xs ${
                      testResult.ok && !testResult.cookiesRotated
                        ? "border-emerald-400/40 bg-emerald-950/40 text-emerald-100"
                        : testResult.ok && testResult.cookiesRotated
                        ? "border-amber-400/40 bg-amber-950/40 text-amber-100"
                        : "border-rose-400/40 bg-rose-950/50 text-rose-100"
                    }`}
                  >
                    <div className="flex items-center justify-between font-bold">
                      <span className="flex items-center gap-1.5">
                        {testResult.ok && !testResult.cookiesRotated ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                        ) : testResult.ok && testResult.cookiesRotated ? (
                          <AlertTriangle className="h-4 w-4 text-amber-400" />
                        ) : (
                          <AlertCircle className="h-4 w-4 text-rose-400" />
                        )}
                        <span>
                          {testResult.ok && !testResult.cookiesRotated
                            ? "Extraction Succeeded!"
                            : testResult.ok && testResult.cookiesRotated
                            ? "Extracted via IP Fallback — Cookies Rotated!"
                            : "Extraction Failed"}
                        </span>
                      </span>
                      <span className="font-mono text-[11px]">
                        {testResult.latencyMs}ms
                      </span>
                    </div>

                    {testResult.cookiesRotated && (
                      <div className="mt-2.5 rounded-xl border border-amber-400/35 bg-amber-950/60 p-2.5 text-[11px] text-amber-100">
                        <strong>Cookie Rotation Detected:</strong> YouTube
                        reported that the stored cookies are no longer valid
                        (rotated in browser). Re-export using{" "}
                        <code className="text-cyan-200">
                          Incognito → youtube.com/robots.txt → Close Window
                        </code>{" "}
                        so Vercel datacenter IPs stay authenticated.
                      </div>
                    )}

                    {testResult.ok ? (
                      <div className="mt-2.5 space-y-1 text-[11px] text-slate-200">
                        <p className="font-semibold text-white">
                          {testResult.title}
                        </p>
                        <p>
                          Extractor: <strong>{testResult.extractor}</strong> •
                          Max Quality:{" "}
                          <strong>
                            {testResult.maxHeight
                              ? `${testResult.maxHeight}p`
                              : "Auto"}
                          </strong>
                        </p>
                        <p>
                          Streams Found:{" "}
                          <strong>{testResult.videoFormatsCount}</strong> video
                          tiers, <strong>{testResult.audioFormatsCount}</strong>{" "}
                          audio presets
                        </p>
                      </div>
                    ) : (
                      <p className="mt-2 break-words font-mono text-[11px] text-rose-200">
                        {testResult.error}
                      </p>
                    )}

                    {testResult.warnings && testResult.warnings.length > 0 && (
                      <div className="mt-2.5 space-y-1 border-t border-white/10 pt-2 font-mono text-[10px] text-amber-200/90">
                        {testResult.warnings.map((w, idx) => (
                          <p key={idx}>WARN: {w}</p>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
