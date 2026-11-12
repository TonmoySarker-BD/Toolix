"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Cpu,
  Database,
  FileUp,
  Info,
  KeyRound,
  Loader2,
  Play,
  ShieldAlert,
  Sparkles,
  Trash2,
  Wrench,
} from "lucide-react";
import { formatShortDateTime, useAdminContext } from "@/components/admin/AdminContext";

interface SettingsApiResponse {
  engine: {
    ready: boolean;
    ytDlpInstalled: boolean;
    ytDlpVersion: string | null;
    ytDlpPath: string | null;
    ffmpegInstalled: boolean;
    ffmpegPath: string | null;
    cookiesConfigured: boolean;
    authSource: string;
  };
  dynamicSettings: {
    hasCookies: boolean;
    cookieRows: number;
    youtubeCookiesCount: number;
    hasYouTubeLoginTokens: boolean;
    expiredCookiesCount: number;
    proxyUrl: string;
    envProxyConfigured: boolean;
    updatedAt: number | null;
  };
}

interface DiagnosticTestResult {
  ok: boolean;
  latencyMs: number;
  title?: string;
  uploader?: string;
  platformId?: string;
  extractor?: string;
  maxHeight?: number;
  videoFormatsCount?: number;
  audioFormatsCount?: number;
  error?: string;
  warnings?: string[];
  cookiesRotated?: boolean;
  botBlocked?: boolean;
}

type ClearScope = "retention90d" | "errors" | "events" | "downloads" | "all";

function AdminSettingsContent() {
  const searchParams = useSearchParams();
  const initialUrlParam = searchParams.get("testUrl") || "";

  const { summary, syncTick, markSynced, triggerSync } = useAdminContext();

  const [settings, setSettings] = useState<SettingsApiResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const [cookiesInput, setCookiesInput] = useState("");
  const [proxyInput, setProxyInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveBanner, setSaveBanner] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  const [testUrl, setTestUrl] = useState(
    initialUrlParam || "https://www.youtube.com/watch?v=aqz-KE-bpKQ"
  );
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<DiagnosticTestResult | null>(
    null
  );

  const [confirmScope, setConfirmScope] = useState<ClearScope | null>(null);
  const [clearingScope, setClearingScope] = useState<ClearScope | null>(null);
  const [maintenanceBanner, setMaintenanceBanner] = useState<string | null>(
    null
  );

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const autoTestedUrlRef = useRef<string>("");

  const fetchSettings = useCallback(
    async (syncProxyField = false) => {
      try {
        const res = await fetch("/api/admin/settings", { cache: "no-store" });
        if (!res.ok) return;
        const json = (await res.json()) as SettingsApiResponse;
        setSettings(json);
        if (syncProxyField) {
          setProxyInput(json.dynamicSettings.proxyUrl || "");
        }
        markSynced();
      } catch {
        // ignore
      } finally {
        setLoading(false);
      }
    },
    [markSynced]
  );

  useEffect(() => {
    fetchSettings(true);
  }, [fetchSettings]);

  // Refresh status badges periodically on global syncTick without wiping user's unsaved inputs
  useEffect(() => {
    if (syncTick > 0) {
      fetchSettings(false);
    }
  }, [syncTick, fetchSettings]);

  const runDiagnosticTest = useCallback(
    async (targetUrl: string) => {
      if (!targetUrl.trim()) return;
      setTesting(true);
      setTestResult(null);
      try {
        const res = await fetch("/api/admin/settings", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "test", testUrl: targetUrl.trim() }),
        });
        const json = (await res.json()) as DiagnosticTestResult;
        setTestResult(json);
        fetchSettings(false);
      } catch {
        setTestResult({
          ok: false,
          latencyMs: 0,
          error: "Network error while contacting diagnostic endpoint.",
        });
      } finally {
        setTesting(false);
      }
    },
    [fetchSettings]
  );

  // If navigated from Error Monitor with ?testUrl=..., prefill and auto-run once
  useEffect(() => {
    if (initialUrlParam && autoTestedUrlRef.current !== initialUrlParam) {
      autoTestedUrlRef.current = initialUrlParam;
      setTestUrl(initialUrlParam);
      runDiagnosticTest(initialUrlParam);
    }
  }, [initialUrlParam, runDiagnosticTest]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setCookiesInput(text);
    setSaveBanner({
      ok: true,
      text: `Loaded "${file.name}" (${text.split(/\r?\n/).length} lines). Click "Save Configuration" to store in MongoDB.`,
    });
    e.target.value = "";
  };

  const handleSaveSettings = async (clearCookies = false) => {
    setSaving(true);
    setSaveBanner(null);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save",
          clearCookies,
          cookiesText: clearCookies ? "" : cookiesInput,
          proxyUrl: proxyInput,
        }),
      });
      const json = await res.json();
      if (!res.ok || json.error) {
        setSaveBanner({
          ok: false,
          text: json.error || "Failed to save configuration.",
        });
        return;
      }

      setSettings({
        engine: json.engine,
        dynamicSettings: json.dynamicSettings,
      });
      setCookiesInput("");
      setSaveBanner({
        ok: true,
        text: clearCookies
          ? "Cleared stored cookies from MongoDB."
          : `Saved live to MongoDB (admin_settings) — ${json.dynamicSettings.cookieRows} active cookie rows.`,
      });
      triggerSync();
    } catch {
      setSaveBanner({
        ok: false,
        text: "Failed to communicate with /api/admin/settings.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleClearData = async (scope: ClearScope) => {
    setClearingScope(scope);
    setMaintenanceBanner(null);
    try {
      const res = await fetch(`/api/admin/analytics?scope=${scope}`, {
        method: "DELETE",
      });
      if (res.ok) {
        const json = await res.json().catch(() => ({}));
        const labels: Record<ClearScope, string> = {
          retention90d: `90-day retention sweep completed (${
            (json.deletedEvents || 0) +
            (json.deletedDownloads || 0) +
            (json.deletedRollups || 0)
          } expired >90d records purged).`,
          errors: "Cleared all error logs from MongoDB.",
          events: "Cleared telemetry event stream and daily rollups.",
          downloads: "Cleared saved download history vault.",
          all: "Reset all CRM analytics, rollups, and download history.",
        };
        setMaintenanceBanner(labels[scope]);
        setConfirmScope(null);
        triggerSync();
      }
    } finally {
      setClearingScope(null);
    }
  };

  const dyn = settings?.dynamicSettings;
  const eng = settings?.engine;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-white">
          Engine & System Settings
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Manage MongoDB-backed YouTube/social cookies, outbound proxy routing,
          live `yt-dlp` extraction diagnostics, and database retention.
        </p>
      </div>

      {/* 4 System Status Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-white/[0.08] bg-[#0c0e16] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>yt-dlp Core</span>
            <Cpu className="h-4 w-4 text-indigo-400" />
          </div>
          <div className="mt-2 font-mono text-lg font-semibold text-white">
            {loading
              ? "..."
              : eng?.ytDlpVersion
              ? `v${eng.ytDlpVersion}`
              : "Unavailable"}
          </div>
          <div
            className={`mt-1 text-xs ${
              eng?.ytDlpInstalled ? "text-emerald-400" : "text-rose-400"
            }`}
          >
            {eng?.ytDlpInstalled ? "Binary verified & ready" : "Binary missing"}
          </div>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#0c0e16] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>FFmpeg Stream Muxer</span>
            <Wrench className="h-4 w-4 text-sky-400" />
          </div>
          <div className="mt-2 font-mono text-lg font-semibold text-white">
            {loading
              ? "..."
              : eng?.ffmpegInstalled
              ? "Active (ffmpeg-static)"
              : "Fallback Mode"}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            {eng?.ffmpegInstalled
              ? "1080p/4K video+audio merge & 320k MP3"
              : "Progressive streams only"}
          </div>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#0c0e16] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Active Cookie Source</span>
            <KeyRound className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 font-mono text-lg font-semibold uppercase text-white">
            {loading ? "..." : eng?.authSource || "none"}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
            {dyn?.hasCookies ? (
              <>
                <span className="text-slate-300">{dyn.cookieRows} rows</span>
                <span className="text-slate-600">·</span>
                <span
                  className={
                    dyn.hasYouTubeLoginTokens
                      ? "text-emerald-400"
                      : "text-amber-400"
                  }
                >
                  {dyn.hasYouTubeLoginTokens
                    ? "YT auth tokens valid"
                    : "No YT login token"}
                </span>
              </>
            ) : (
              <span className="text-slate-500">Unauthenticated guest mode</span>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#0c0e16] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>MongoDB Database</span>
            <Database className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 font-mono text-lg font-semibold text-white">
            {summary?.db.connected
              ? `Connected (${summary.db.name})`
              : "Disconnected"}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            {summary?.counts.downloads ?? 0} saved files in Download Vault
          </div>
        </div>
      </div>

      {/* Main Two-Column Settings Workspace */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: MongoDB Cookie & Proxy Manager */}
        <div className="rounded-xl border border-white/[0.08] bg-[#0c0e16] p-5 xl:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-white">
                MongoDB Cookie & Proxy Manager
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Stored in `admin_settings` so Vercel serverless instances apply
                updates immediately without redeploying.
              </p>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.json"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-3 py-1.5 text-xs font-medium text-indigo-200 transition hover:border-indigo-400/50 hover:bg-indigo-500/20 hover:text-white"
            >
              <FileUp className="h-3.5 w-3.5" />
              Upload cookies.txt / .json
            </button>
          </div>

          {/* Concise Anti-Rotation Export Tip */}
          <div className="mt-4 rounded-lg border border-indigo-500/20 bg-indigo-500/[0.05] p-3 text-xs text-slate-300">
            <div className="flex items-center gap-1.5 font-medium text-indigo-300">
              <Info className="h-3.5 w-3.5 shrink-0" />
              Prevent YouTube Cookie Rotation on Production
            </div>
            <ol className="mt-1.5 list-inside list-decimal space-y-0.5 text-[11px] text-slate-400">
              <li>
                Open a fresh <strong>Incognito / Private</strong> window and
                sign in to YouTube.
              </li>
              <li>
                In the same tab, open{" "}
                <code className="rounded bg-white/[0.06] px-1 text-slate-200">
                  https://www.youtube.com/robots.txt
                </code>
              </li>
              <li>
                Export cookies using <em>Get cookies.txt LOCALLY</em>, then{" "}
                <strong>immediately close the Incognito window</strong> without
                logging out so your browser never rotates `SIDCC`.
              </li>
            </ol>
          </div>

          {saveBanner && (
            <div
              className={`mt-4 rounded-lg border px-3 py-2 text-xs ${
                saveBanner.ok
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
                  : "border-rose-500/30 bg-rose-500/10 text-rose-200"
              }`}
            >
              {saveBanner.text}
            </div>
          )}

          <div className="mt-4 space-y-4">
            <div>
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <label className="font-medium text-slate-300">
                  Server Cookies (Netscape `cookies.txt` or JSON array)
                </label>
                {dyn?.expiredCookiesCount ? (
                  <span className="text-[11px] text-amber-400">
                    {dyn.expiredCookiesCount} expired cookie rows detected
                  </span>
                ) : null}
              </div>
              <textarea
                rows={6}
                value={cookiesInput}
                onChange={(e) => setCookiesInput(e.target.value)}
                placeholder={
                  dyn?.hasCookies
                    ? `# ${dyn.cookieRows} cookie rows (${dyn.youtubeCookiesCount} YouTube) active in MongoDB.\n# Paste new cookies.txt or JSON export here to overwrite...`
                    : "# Paste Netscape HTTP Cookie File or JSON cookie export here..."
                }
                className="w-full rounded-lg border border-white/[0.08] bg-[#08090e] p-3 font-mono text-xs text-slate-200 placeholder:text-slate-500 focus:border-indigo-500/50 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Optional Outbound Proxy URL (for cloud datacenter IPs)
              </label>
              <input
                type="text"
                value={proxyInput}
                onChange={(e) => setProxyInput(e.target.value)}
                placeholder="http://user:pass@proxy-host:port or socks5://..."
                className="w-full rounded-lg border border-white/[0.08] bg-[#08090e] px-3 py-2 font-mono text-xs text-slate-200 placeholder:text-slate-500 focus:border-indigo-500/50 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <span className="text-[11px] text-slate-500">
                {dyn?.updatedAt
                  ? `Last updated: ${formatShortDateTime(dyn.updatedAt)}`
                  : "No custom config saved yet"}
              </span>

              <div className="flex items-center gap-2">
                {dyn?.hasCookies && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSaveSettings(true)}
                    className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50"
                  >
                    Clear Stored Cookies
                  </button>
                )}

                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveSettings(false)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-50"
                >
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="h-3.5 w-3.5" />
                  )}
                  Save Configuration
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Live Extraction Diagnostic Tester */}
        <div className="rounded-xl border border-white/[0.08] bg-[#0c0e16] p-5 xl:col-span-5">
          <h2 className="text-sm font-semibold text-white">
            Live Extraction Diagnostic Tester
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Test any YouTube, Facebook, Instagram, or TikTok link against your
            active MongoDB credentials and inspect raw `yt-dlp` output.
          </p>

          <div className="mt-4 space-y-3">
            <input
              type="url"
              value={testUrl}
              onChange={(e) => setTestUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=..."
              className="w-full rounded-lg border border-white/[0.08] bg-[#08090e] px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:border-indigo-500/50 focus:outline-none"
            />

            <button
              type="button"
              disabled={testing || !testUrl.trim()}
              onClick={() => runDiagnosticTest(testUrl)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/15 px-4 py-2 text-xs font-semibold text-emerald-200 transition hover:border-emerald-400/50 hover:bg-emerald-500/25 hover:text-white disabled:opacity-50"
            >
              {testing ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Running Live Extraction...
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  Run Live Extraction Test
                </>
              )}
            </button>
          </div>

          {testResult && (
            <div className="mt-4 space-y-3">
              {testResult.cookiesRotated && (
                <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
                    YouTube Cookies Rotated / Expired
                  </div>
                  <p className="mt-1 text-[11px] text-amber-200/80">
                    YouTube invalidated the stored session cookies (`SIDCC`).
                    Re-export using the Incognito `youtube.com/robots.txt`
                    method on the left.
                  </p>
                </div>
              )}

              {testResult.ok ? (
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/[0.07] p-3.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-300">
                      <CheckCircle2 className="h-4 w-4" />
                      Extraction Succeeded
                    </span>
                    <span className="font-mono text-[11px] text-emerald-300/80">
                      {testResult.latencyMs}ms
                    </span>
                  </div>

                  <div className="mt-2.5 space-y-1 text-slate-200">
                    <div className="line-clamp-2 font-medium text-white">
                      {testResult.title}
                    </div>
                    {testResult.uploader && (
                      <div className="text-[11px] text-slate-400">
                        Uploader: {testResult.uploader}
                      </div>
                    )}
                  </div>

                  <div className="mt-3 grid grid-cols-3 gap-2 border-t border-white/[0.08] pt-2.5 text-center font-mono text-[11px]">
                    <div className="rounded bg-black/30 px-2 py-1.5">
                      <div className="text-slate-400">Max Quality</div>
                      <div className="mt-0.5 font-semibold text-white">
                        {testResult.maxHeight ? `${testResult.maxHeight}p` : "Audio"}
                      </div>
                    </div>
                    <div className="rounded bg-black/30 px-2 py-1.5">
                      <div className="text-slate-400">Video Tiers</div>
                      <div className="mt-0.5 font-semibold text-white">
                        {testResult.videoFormatsCount ?? 0}
                      </div>
                    </div>
                    <div className="rounded bg-black/30 px-2 py-1.5">
                      <div className="text-slate-400">Audio Tiers</div>
                      <div className="mt-0.5 font-semibold text-white">
                        {testResult.audioFormatsCount ?? 0}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-lg border border-rose-500/30 bg-rose-950/25 p-3.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-rose-300">
                      <AlertTriangle className="h-4 w-4" />
                      Extraction Failed
                    </span>
                    <span className="font-mono text-[11px] text-rose-300/80">
                      {testResult.latencyMs}ms
                    </span>
                  </div>
                  <pre className="mt-2.5 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded bg-black/40 p-2.5 font-mono text-[11px] text-rose-200">
                    {testResult.error}
                  </pre>
                </div>
              )}

              {testResult.warnings && testResult.warnings.length > 0 && (
                <div className="rounded-lg border border-white/[0.08] bg-[#08090e] p-2.5 font-mono text-[11px] text-amber-300/90">
                  {testResult.warnings.map((w, idx) => (
                    <div key={idx} className="truncate" title={w}>
                      • {w}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Data Maintenance / Retention Controls */}
      <div className="rounded-xl border border-white/[0.08] bg-[#0c0e16] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-rose-400" />
              <h2 className="text-sm font-semibold text-white">
                Database Retention &amp; Maintenance
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Automatic 90-day data cleanup is active on `telemetry_events`,
              `download_history`, and `daily_rollups` via MongoDB TTL indexes +
              scheduled 6h server sweeps.
            </p>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
            Auto-Cleanup: 90 Days Active
          </span>
        </div>

        {maintenanceBanner && (
          <div className="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
            {maintenanceBanner}
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          {(
            [
              { scope: "retention90d", label: "Purge >90d Old Data Now" },
              { scope: "errors", label: "Clear Error Logs" },
              { scope: "events", label: "Clear Activity Stream" },
              { scope: "downloads", label: "Clear Download Vault" },
              { scope: "all", label: "Reset All Analytics Data" },
            ] as Array<{ scope: ClearScope; label: string }>
          ).map(({ scope, label }) => {
            const isConfirming = confirmScope === scope;
            const isDangerAll = scope === "all";
            return isConfirming ? (
              <div
                key={scope}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1.5 text-xs"
              >
                <span className="font-medium text-rose-200">{label}?</span>
                <button
                  type="button"
                  disabled={clearingScope === scope}
                  onClick={() => handleClearData(scope)}
                  className="rounded bg-rose-500 px-2 py-0.5 font-semibold text-white hover:bg-rose-400 disabled:opacity-50"
                >
                  {clearingScope === scope ? "Working..." : "Confirm"}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmScope(null)}
                  className="px-1.5 text-slate-300 hover:text-white"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                key={scope}
                type="button"
                onClick={() => setConfirmScope(scope)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                  isDangerAll
                    ? "border-rose-500/30 bg-rose-500/10 text-rose-300 hover:border-rose-500/50 hover:bg-rose-500/20"
                    : "border-white/[0.08] bg-white/[0.03] text-slate-300 hover:border-white/[0.16] hover:text-white"
                }`}
              >
                <Trash2 className="h-3.5 w-3.5" />
                {label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function AdminSettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center py-20 text-sm text-slate-400">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-indigo-400" />
          Loading settings...
        </div>
      }
    >
      <AdminSettingsContent />
    </Suspense>
  );
}
