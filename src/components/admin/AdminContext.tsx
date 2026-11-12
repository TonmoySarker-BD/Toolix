"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Check, ChevronLeft, ChevronRight, Copy } from "lucide-react";
import type { AdminSummaryPayload } from "@/lib/analytics";

const LIVE_CHANNEL_NAME = "toolix-crm-live";
const POLL_INTERVAL_MS = 5000;

interface AdminContextValue {
  days: number;
  setDays: (d: number) => void;
  liveEnabled: boolean;
  setLiveEnabled: React.Dispatch<React.SetStateAction<boolean>>;
  syncTick: number;
  lastSyncedAt: number | null;
  markSynced: () => void;
  triggerSync: () => void;
  summary: AdminSummaryPayload | null;
  onLogout: () => Promise<void>;
}

const AdminContext = createContext<AdminContextValue | null>(null);

export function useAdminContext(): AdminContextValue {
  const ctx = useContext(AdminContext);
  if (!ctx) {
    throw new Error("useAdminContext must be used inside AdminProvider");
  }
  return ctx;
}

export function AdminProvider({
  children,
  onLogout,
  onUnauthorized,
}: {
  children: React.ReactNode;
  onLogout: () => Promise<void>;
  onUnauthorized: () => void;
}) {
  const [days, setDays] = useState<number>(30);
  const [liveEnabled, setLiveEnabled] = useState<boolean>(true);
  const [syncTick, setSyncTick] = useState<number>(0);
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [summary, setSummary] = useState<AdminSummaryPayload | null>(null);

  const markSynced = useCallback(() => {
    setLastSyncedAt(Date.now());
  }, []);

  const triggerSync = useCallback(() => {
    setSyncTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/analytics?view=summary", { cache: "no-store" })
      .then(async (res) => {
        if (res.status === 401) {
          onUnauthorized();
          return null;
        }
        if (!res.ok) return null;
        return (await res.json()) as AdminSummaryPayload;
      })
      .then((data) => {
        if (active && data) {
          setSummary(data);
          setLastSyncedAt(Date.now());
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [syncTick, onUnauthorized]);

  useEffect(() => {
    if (!liveEnabled) return;

    const interval = setInterval(() => {
      if (
        typeof document === "undefined" ||
        document.visibilityState === "visible"
      ) {
        setSyncTick((t) => t + 1);
      }
    }, POLL_INTERVAL_MS);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        setSyncTick((t) => t + 1);
      }
    };

    window.addEventListener("focus", handleVisibilityOrFocus);
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);

    let channel: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== "undefined") {
        channel = new BroadcastChannel(LIVE_CHANNEL_NAME);
        channel.onmessage = () => {
          setSyncTick((t) => t + 1);
        };
      }
    } catch {
      // ignore
    }

    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", handleVisibilityOrFocus);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
      if (channel) {
        channel.close();
      }
    };
  }, [liveEnabled]);

  const value = useMemo<AdminContextValue>(
    () => ({
      days,
      setDays,
      liveEnabled,
      setLiveEnabled,
      syncTick,
      lastSyncedAt,
      markSynced,
      triggerSync,
      summary,
      onLogout,
    }),
    [
      days,
      liveEnabled,
      syncTick,
      lastSyncedAt,
      markSynced,
      triggerSync,
      summary,
      onLogout,
    ]
  );

  return (
    <AdminContext.Provider value={value}>{children}</AdminContext.Provider>
  );
}

// --- Shared Formatting & UI Primitives ---

export function formatRelativeTime(ts: number, now = Date.now()): string {
  const diffSec = Math.max(0, Math.floor((now - ts) / 1000));
  if (diffSec < 3) return "just now";
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  return `${diffDays}d ago`;
}

export function formatShortDateTime(ts: number): string {
  return new Date(ts).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function SingleCopyChip({
  label,
  value,
  compact = false,
}: {
  label: string;
  value: string;
  compact?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!value) return;
    navigator.clipboard?.writeText(value).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      title={`Click to copy ${label}: ${value}`}
      className="group inline-flex max-w-full items-center gap-1.5 rounded-md border border-white/[0.08] bg-white/[0.03] px-2 py-0.5 font-mono text-[11px] text-slate-200 transition hover:border-indigo-400/40 hover:bg-indigo-500/10 hover:text-white"
    >
      <span className="shrink-0 text-[9px] font-semibold uppercase tracking-wider text-slate-500 group-hover:text-indigo-300">
        {label}
      </span>
      <span
        className={
          compact ? "max-w-[175px] truncate" : "max-w-[240px] truncate"
        }
      >
        {value}
      </span>
      {copied ? (
        <Check className="h-3 w-3 shrink-0 text-emerald-400" />
      ) : (
        <Copy className="h-2.5 w-2.5 shrink-0 text-slate-500 opacity-70 transition group-hover:text-indigo-300 group-hover:opacity-100" />
      )}
    </button>
  );
}

export function CopyIpBadge({
  ip,
  ipv4,
  ipv6,
  inline = false,
}: {
  ip: string;
  ipv4?: string;
  ipv6?: string;
  inline?: boolean;
}) {
  const resolvedV4 =
    ipv4 || (!ip.includes(":") && !ip.endsWith(".x") ? ip : undefined);
  const resolvedV6 = ipv6 || (ip.includes(":") && !ip.endsWith(":x") ? ip : undefined);

  if (resolvedV4 || resolvedV6) {
    return (
      <div
        className={
          inline
            ? "inline-flex flex-wrap items-center gap-1.5"
            : "flex flex-col items-start gap-1"
        }
      >
        {resolvedV4 && <SingleCopyChip label="IPv4" value={resolvedV4} />}
        {resolvedV6 && (
          <SingleCopyChip label="IPv6" value={resolvedV6} compact={!inline} />
        )}
      </div>
    );
  }

  // Fallback for legacy pre-update rows that only stored masked IP (e.g. 182.252.76.x)
  return <SingleCopyChip label="Legacy" value={ip || "Unknown"} />;
}

export function AdminPagination({
  page,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
  itemLabel = "records",
}: {
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (nextPage: number) => void;
  itemLabel?: string;
}) {
  if (totalItems === 0) return null;

  const start = (page - 1) * pageSize + 1;
  const end = Math.min(totalItems, page * pageSize);

  const buildPages = (): Array<number | "ellipsis"> => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages: Array<number | "ellipsis"> = [1];
    if (page > 3) pages.push("ellipsis");
    const winStart = Math.max(2, page - 1);
    const winEnd = Math.min(totalPages - 1, page + 1);
    for (let p = winStart; p <= winEnd; p++) {
      pages.push(p);
    }
    if (page < totalPages - 2) pages.push("ellipsis");
    pages.push(totalPages);
    return pages;
  };

  return (
    <div className="flex flex-col items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#0c0e16] px-4 py-3 text-xs sm:flex-row">
      <div className="text-slate-400">
        Showing{" "}
        <span className="font-mono font-semibold text-white">{start}</span>–
        <span className="font-mono font-semibold text-white">{end}</span> of{" "}
        <span className="font-mono font-semibold text-white">{totalItems}</span>{" "}
        {itemLabel} ({pageSize} per page)
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#08090e] px-2.5 py-1.5 font-medium text-slate-300 transition hover:border-white/[0.18] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          Prev
        </button>

        {buildPages().map((item, idx) =>
          item === "ellipsis" ? (
            <span key={`el-${idx}`} className="px-1.5 text-slate-500">
              …
            </span>
          ) : (
            <button
              key={item}
              type="button"
              onClick={() => onPageChange(item)}
              className={`min-w-[30px] rounded-lg border px-2 py-1.5 font-mono text-xs font-semibold transition ${
                item === page
                  ? "border-indigo-500/50 bg-indigo-600 text-white"
                  : "border-white/[0.08] bg-[#08090e] text-slate-300 hover:border-white/[0.18] hover:text-white"
              }`}
            >
              {item}
            </button>
          )
        )}

        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#08090e] px-2.5 py-1.5 font-medium text-slate-300 transition hover:border-white/[0.18] hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
        >
          Next
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
