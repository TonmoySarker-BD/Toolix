"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertOctagon,
  ArrowRight,
  Download,
  ExternalLink,
  Globe,
  HardDrive,
  Laptop,
  Loader2,
  Users,
  Zap,
} from "lucide-react";
import { PLATFORMS, PlatformId, formatBytes } from "@/lib/platforms";
import type { AdminOverviewPayload } from "@/lib/analytics";
import { PlatformIcon } from "@/components/PlatformIcons";
import {
  formatRelativeTime,
  useAdminContext,
} from "@/components/admin/AdminContext";
import {
  type AreaSeriesConfig,
  SmoothAreaChart,
} from "@/components/admin/SmoothAreaChart";

type TimelinePoint = AdminOverviewPayload["timeline"][number];

const VISITS_SERIES: AreaSeriesConfig<TimelinePoint>[] = [
  {
    key: "visits",
    label: "Visits",
    color: "#818cf8", // Soft Indigo/Periwinkle matching reference palette
    fillOpacityTop: 0.4,
    fillOpacityBottom: 0.03,
  },
];

const ALL_OPS_SERIES: AreaSeriesConfig<TimelinePoint>[] = [
  {
    key: "extractions",
    label: "Extractions",
    color: "#38bdf8", // Sky Cyan
    fillOpacityTop: 0.34,
    fillOpacityBottom: 0.02,
  },
  {
    key: "downloads",
    label: "Downloads",
    color: "#4ade80", // Emerald Mint matching reference green area
    fillOpacityTop: 0.36,
    fillOpacityBottom: 0.02,
  },
  {
    key: "errors",
    label: "Errors",
    color: "#fb7185", // Rose Coral
    fillOpacityTop: 0.28,
    fillOpacityBottom: 0.02,
  },
];

export default function AdminOverviewPage() {
  const { days, syncTick, markSynced } = useAdminContext();
  const [data, setData] = useState<AdminOverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [hiddenOpsKeys, setHiddenOpsKeys] = useState<Record<string, boolean>>(
    {}
  );

  useEffect(() => {
    let active = true;
    fetch(`/api/admin/analytics?view=overview&days=${days}`, {
      cache: "no-store",
    })
      .then(async (res) => {
        if (!res.ok) {
          const j = await res.json().catch(() => ({}));
          throw new Error(j?.error || "Failed to load overview metrics.");
        }
        return (await res.json()) as AdminOverviewPayload;
      })
      .then((json) => {
        if (!active) return;
        setData(json);
        setError(null);
        markSynced();
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Load error");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [days, syncTick, markSynced]);

  const activeOpsSeries = useMemo(() => {
    const filtered = ALL_OPS_SERIES.filter((s) => !hiddenOpsKeys[s.key]);
    return filtered.length > 0 ? filtered : ALL_OPS_SERIES;
  }, [hiddenOpsKeys]);

  const toggleOpsSeries = (key: string) => {
    setHiddenOpsKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  if (loading && !data) {
    return (
      <div className="flex items-center justify-center py-24 text-sm text-slate-400">
        <Loader2 className="mr-2 h-4 w-4 animate-spin text-indigo-400" />
        Loading overview analytics...
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-200">
        {error}
      </div>
    );
  }

  if (!data) return null;

  const { kpis } = data;

  return (
    <div className="space-y-6">
      {/* Executive KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-white/[0.08] bg-[#0c0e16] p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-medium">Visitors ({days}d)</span>
            <Users className="h-4 w-4 text-indigo-400" />
          </div>
          <div className="mt-2.5 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-bold text-white">
              {kpis.visits.toLocaleString()}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              {kpis.activeNow} active now
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {kpis.uniqueVisitors.toLocaleString()} unique visitors
          </p>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#0c0e16] p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-medium">Extractions</span>
            <Zap className="h-4 w-4 text-sky-400" />
          </div>
          <div className="mt-2.5 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-bold text-white">
              {kpis.extractions.toLocaleString()}
            </span>
            <span className="font-mono text-xs font-semibold text-sky-300">
              {kpis.extractSuccessRate}% ok
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            Avg speed:{" "}
            {kpis.avgLatencyMs > 0
              ? `${(kpis.avgLatencyMs / 1000).toFixed(2)}s`
              : "—"}
          </p>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#0c0e16] p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-medium">Downloads</span>
            <Download className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2.5 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-bold text-white">
              {kpis.downloads.toLocaleString()}
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-xs text-emerald-300">
              <HardDrive className="h-3 w-3" />
              {formatBytes(kpis.bandwidthBytes)}
            </span>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {kpis.videoDownloads} video • {kpis.audioDownloads} audio
          </p>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#0c0e16] p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-medium">Failed Operations</span>
            <AlertOctagon className="h-4 w-4 text-rose-400" />
          </div>
          <div className="mt-2.5 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-bold text-white">
              {kpis.errors.toLocaleString()}
            </span>
            <Link
              href="/admin/errors"
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-300 hover:text-indigo-200"
            >
              Inspect <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {kpis.errors === 0
              ? "All systems healthy"
              : "View full traces in Error Monitor"}
          </p>
        </div>
      </div>

      {/* Dual Smooth Area Charts: 1. Visits Only | 2. Extractions, Downloads & Errors */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Chart 1: Visits Only */}
        <div className="rounded-xl border border-white/[0.08] bg-[#0c0e16] p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Visitor Traffic
              </h2>
              <p className="text-xs text-slate-500">
                Daily page visits over the {days}-day window
              </p>
            </div>

            <div className="flex items-center gap-2 rounded-lg border border-indigo-500/20 bg-indigo-500/[0.07] px-2.5 py-1 text-xs">
              <span className="h-2 w-2 rounded-full bg-indigo-400" />
              <span className="text-slate-300">Visits:</span>
              <strong className="font-mono font-semibold text-white">
                {kpis.visits.toLocaleString()}
              </strong>
            </div>
          </div>

          <SmoothAreaChart
            data={data.timeline}
            xKey="date"
            series={VISITS_SERIES}
            height={250}
          />
        </div>

        {/* Chart 2: Extractions, Downloads & Errors */}
        <div className="rounded-xl border border-white/[0.08] bg-[#0c0e16] p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Extractions, Downloads &amp; Errors
              </h2>
              <p className="text-xs text-slate-500">
                Media pipeline activity &amp; failure rate trend
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              {ALL_OPS_SERIES.map((s) => {
                const isOff = Boolean(hiddenOpsKeys[s.key]);
                return (
                  <button
                    key={s.key}
                    type="button"
                    onClick={() => toggleOpsSeries(s.key)}
                    title={`Click to toggle ${s.label}`}
                    className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 transition ${
                      isOff
                        ? "border-white/[0.06] bg-transparent text-slate-600 line-through"
                        : "border-white/[0.08] bg-white/[0.03] text-slate-200 hover:border-white/20"
                    }`}
                  >
                    <span
                      style={{ backgroundColor: s.color }}
                      className={`h-2 w-2 rounded-full ${
                        isOff ? "opacity-30" : ""
                      }`}
                    />
                    <span>{s.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <SmoothAreaChart
            data={data.timeline}
            xKey="date"
            series={activeOpsSeries}
            height={250}
          />
        </div>
      </div>

      {/* Platform Performance + Top Requested Media */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Platform Breakdown */}
        <div className="rounded-xl border border-white/[0.08] bg-[#0c0e16] p-5 lg:col-span-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Platform Breakdown
              </h2>
              <p className="text-xs text-slate-500">
                Extractions, downloads &amp; failures by source
              </p>
            </div>
            <Activity className="h-4 w-4 text-slate-500" />
          </div>

          {data.platforms.length === 0 ? (
            <p className="py-12 text-center text-xs text-slate-500">
              No platform requests recorded yet.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/[0.06] text-[11px] text-slate-500">
                    <th className="pb-2 font-medium">Platform</th>
                    <th className="pb-2 text-right font-medium">Extracts</th>
                    <th className="pb-2 text-right font-medium">Downloads</th>
                    <th className="pb-2 text-right font-medium">Errors</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {data.platforms.map((item) => {
                    const p =
                      PLATFORMS[item.id as PlatformId] || PLATFORMS.universal;
                    return (
                      <tr key={item.id} className="text-slate-300">
                        <td className="py-2.5">
                          <span className="flex items-center gap-2 font-medium text-white">
                            <span style={{ color: p.color }}>
                              <PlatformIcon
                                platform={p.id}
                                className="h-3.5 w-3.5"
                              />
                            </span>
                            {p.name}
                          </span>
                        </td>
                        <td className="py-2.5 text-right font-mono text-sky-300">
                          {item.extractions}
                        </td>
                        <td className="py-2.5 text-right font-mono text-emerald-300">
                          {item.downloads}
                        </td>
                        <td className="py-2.5 text-right font-mono">
                          <span
                            className={
                              item.errors > 0
                                ? "text-rose-400"
                                : "text-slate-500"
                            }
                          >
                            {item.errors}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Top Media */}
        <div className="rounded-xl border border-white/[0.08] bg-[#0c0e16] p-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Top Requested Media
              </h2>
              <p className="text-xs text-slate-500">
                Most extracted &amp; downloaded URLs
              </p>
            </div>
            <Link
              href="/admin/activity"
              className="text-xs font-medium text-indigo-300 hover:text-indigo-200"
            >
              Full Activity →
            </Link>
          </div>

          {data.topMedia.length === 0 ? (
            <p className="py-12 text-center text-xs text-slate-500">
              No media extractions yet.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-white/[0.05]">
              {data.topMedia.map((m) => {
                const p =
                  PLATFORMS[m.platformId as PlatformId] || PLATFORMS.universal;
                return (
                  <div
                    key={m.url}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {m.thumbnail ? (
                        <img
                          src={m.thumbnail}
                          alt=""
                          className="h-9 w-14 shrink-0 rounded-md border border-white/10 object-cover"
                        />
                      ) : (
                        <div className="flex h-9 w-14 shrink-0 items-center justify-center rounded-md border border-white/10 bg-white/[0.03]">
                          <span style={{ color: p.color }}>
                            <PlatformIcon
                              platform={p.id}
                              className="h-4 w-4"
                            />
                          </span>
                        </div>
                      )}
                      <div className="min-w-0">
                        <a
                          href={m.url}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center gap-1 truncate text-xs font-medium text-white hover:text-indigo-300"
                        >
                          <span className="truncate">{m.title}</span>
                          <ExternalLink className="h-3 w-3 shrink-0 opacity-60" />
                        </a>
                        <p className="text-[11px] text-slate-500">
                          {p.name} • {formatRelativeTime(m.lastSeen)}
                        </p>
                      </div>
                    </div>

                    <div className="shrink-0 text-right font-mono text-[11px]">
                      <div className="text-emerald-300">{m.downloads} dl</div>
                      <div className="text-slate-500">{m.extractions} ext</div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Audience Segments */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <div className="rounded-xl border border-white/[0.08] bg-[#0c0e16] p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-semibold text-white">
              Top Countries &amp; Referrers
            </span>
            <Globe className="h-3.5 w-3.5" />
          </div>
          {data.audience.countries.length === 0 ? (
            <p className="mt-6 text-xs text-slate-500">No visitor geo data.</p>
          ) : (
            <div className="mt-3 space-y-2">
              {data.audience.countries.map((c) => (
                <div
                  key={c.code}
                  className="flex items-center justify-between rounded-lg bg-white/[0.02] px-3 py-1.5 text-xs"
                >
                  <span className="font-medium text-slate-200">{c.code}</span>
                  <span className="font-mono text-slate-400">{c.count}</span>
                </div>
              ))}
            </div>
          )}

          <div className="mt-4 border-t border-white/[0.06] pt-3">
            <p className="text-[11px] font-medium text-slate-400">
              Top Referrers
            </p>
            <div className="mt-2 space-y-1.5">
              {data.audience.referrers.map((r) => (
                <div
                  key={r.name}
                  className="flex items-center justify-between text-xs text-slate-300"
                >
                  <span className="truncate">{r.name}</span>
                  <span className="font-mono text-slate-500">{r.count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#0c0e16] p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="font-semibold text-white">Devices &amp; OS</span>
            <Laptop className="h-3.5 w-3.5" />
          </div>

          <div className="mt-3 space-y-2">
            {data.audience.devices.map((d) => (
              <div
                key={d.name}
                className="flex items-center justify-between rounded-lg bg-white/[0.02] px-3 py-1.5 text-xs"
              >
                <span className="font-medium text-slate-200">{d.name}</span>
                <span className="font-mono text-slate-400">{d.count}</span>
              </div>
            ))}
          </div>

          <div className="mt-4 border-t border-white/[0.06] pt-3">
            <p className="text-[11px] font-medium text-slate-400">
              Browsers / Platforms
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {data.audience.browsers.map((b) => (
                <span
                  key={b.name}
                  className="rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 text-[11px] text-slate-300"
                >
                  {b.name}: <strong className="font-mono">{b.count}</strong>
                </span>
              ))}
              {data.audience.os.map((o) => (
                <span
                  key={o.name}
                  className="rounded-md border border-white/[0.08] bg-white/[0.02] px-2 py-0.5 text-[11px] text-slate-400"
                >
                  {o.name}: <strong className="font-mono">{o.count}</strong>
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
