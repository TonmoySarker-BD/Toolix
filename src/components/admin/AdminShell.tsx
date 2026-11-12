"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  AlertOctagon,
  ArrowUpRight,
  Database,
  Eye,
  EyeOff,
  LayoutDashboard,
  Loader2,
  Lock,
  LogOut,
  Menu,
  Radio,
  RefreshCw,
  Settings,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  AdminProvider,
  formatRelativeTime,
  useAdminContext,
} from "./AdminContext";

interface NavItem {
  href: string;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeKey?: "downloads" | "errors";
}

const NAV_ITEMS: NavItem[] = [
  {
    href: "/admin",
    label: "Overview Analytics",
    subtitle: "KPIs, daily traffic & audience metrics",
    icon: LayoutDashboard,
  },
  {
    href: "/admin/activity",
    label: "Activity Monitor",
    subtitle: "Live visitor logs, full IPs & download vault",
    icon: Activity,
    badgeKey: "downloads",
  },
  {
    href: "/admin/errors",
    label: "Error Monitor",
    subtitle: "Extraction & stream failure diagnostics",
    icon: AlertOctagon,
    badgeKey: "errors",
  },
  {
    href: "/admin/settings",
    label: "Settings",
    subtitle: "Engine status, cookies, proxy & storage",
    icon: Settings,
  },
];

function InnerCrmFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    days,
    setDays,
    liveEnabled,
    setLiveEnabled,
    lastSyncedAt,
    triggerSync,
    summary,
    onLogout,
  } = useAdminContext();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [clockNow, setClockNow] = useState(() => Date.now());

  // Tick relative "Synced Xs ago" label every second so live status feels tactile
  useEffect(() => {
    const id = setInterval(() => setClockNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  const activeNav =
    NAV_ITEMS.find((item) =>
      item.href === "/admin"
        ? pathname === "/admin"
        : pathname.startsWith(item.href)
    ) || NAV_ITEMS[0];

  const showDaysFilter = pathname !== "/admin/settings";

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col justify-between">
      <div>
        {/* Brand Header */}
        <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
          <Link href="/admin" className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#11131d] p-1.5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo.png"
                alt="Toolix"
                width={20}
                height={20}
                className="h-5 w-5 object-contain"
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold tracking-tight text-white">
                  Toolix
                </span>
                <span className="rounded border border-indigo-400/30 bg-indigo-500/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-indigo-300">
                  CRM
                </span>
              </div>
              <p className="text-[11px] text-slate-500">Developer Console</p>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-white/5 hover:text-white lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="space-y-1 px-3 py-4">
          <p className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            Workspace Pages
          </p>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === "/admin"
                ? pathname === "/admin"
                : pathname.startsWith(item.href);

            const badgeVal =
              item.badgeKey === "errors"
                ? summary?.counts.errors || 0
                : item.badgeKey === "downloads"
                ? summary?.counts.downloads || 0
                : 0;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`group flex items-center justify-between rounded-lg px-3 py-2.5 text-xs font-medium transition ${
                  isActive
                    ? "bg-indigo-500/15 text-white ring-1 ring-inset ring-indigo-400/30"
                    : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-200"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={`h-4 w-4 ${
                      isActive
                        ? "text-indigo-400"
                        : "text-slate-500 group-hover:text-slate-300"
                    }`}
                  />
                  <span>{item.label}</span>
                </span>

                {badgeVal > 0 && (
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                      item.badgeKey === "errors"
                        ? "bg-rose-500/20 text-rose-300 ring-1 ring-inset ring-rose-500/30"
                        : "bg-white/[0.07] text-slate-300"
                    }`}
                  >
                    {badgeVal}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Bottom Infrastructure & Session Panel */}
      <div className="space-y-3 border-t border-white/[0.07] p-4">
        <div className="rounded-lg border border-white/[0.07] bg-[#090b11] p-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-medium text-slate-300">
              <Database className="h-3.5 w-3.5 text-slate-400" />
              <span>MongoDB</span>
            </span>
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                summary?.db.connected ? "text-emerald-400" : "text-amber-400"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  summary?.db.connected ? "bg-emerald-400" : "bg-amber-400"
                }`}
              />
              {summary ? (summary.db.connected ? summary.db.name : "Offline") : "..."}
            </span>
          </div>

          <div className="mt-2 flex items-center justify-between border-t border-white/[0.06] pt-2 text-[11px] text-slate-400">
            <span>Active visitors (15m)</span>
            <span className="font-mono font-semibold text-white">
              {summary?.counts.activeNow ?? 0}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Link
            href="/"
            target="_blank"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-xs font-medium text-slate-300 transition hover:bg-white/[0.07] hover:text-white"
          >
            <span>Public App</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>

          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-500/20 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#08090e] text-slate-100">
      {/* Desktop Fixed Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-white/[0.07] bg-[#0c0e16] lg:block">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-64 border-r border-white/[0.08] bg-[#0c0e16]">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="lg:pl-64">
        {/* Sticky Top Command Bar */}
        <header className="sticky top-0 z-20 border-b border-white/[0.07] bg-[#08090e]/90 backdrop-blur-md">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="rounded-lg border border-white/10 bg-white/[0.03] p-2 text-slate-300 hover:bg-white/[0.07] lg:hidden"
                aria-label="Open navigation"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div>
                <h1 className="text-base font-bold tracking-tight text-white">
                  {activeNav.label}
                </h1>
                <p className="hidden text-xs text-slate-400 sm:block">
                  {activeNav.subtitle}
                </p>
              </div>
            </div>

            {/* Right Real-Time Controls */}
            <div className="flex flex-wrap items-center gap-2">
              {/* Real-time Live Stream Toggle */}
              <button
                type="button"
                onClick={() => setLiveEnabled((prev) => !prev)}
                title={
                  liveEnabled
                    ? "Real-time auto-sync active (every 5s). Click to pause."
                    : "Live auto-sync paused. Click to resume."
                }
                className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                  liveEnabled
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/15"
                    : "border-white/10 bg-white/[0.03] text-slate-400 hover:text-slate-200"
                }`}
              >
                <span className="relative flex h-2 w-2">
                  {liveEnabled && (
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  )}
                  <span
                    className={`relative inline-flex h-2 w-2 rounded-full ${
                      liveEnabled ? "bg-emerald-400" : "bg-slate-500"
                    }`}
                  />
                </span>
                <span className="font-semibold">
                  {liveEnabled ? "LIVE" : "PAUSED"}
                </span>
                {lastSyncedAt && (
                  <span className="hidden border-l border-white/15 pl-2 font-mono text-[11px] text-slate-300 sm:inline">
                    {formatRelativeTime(lastSyncedAt, clockNow)}
                  </span>
                )}
              </button>

              {/* Time Window Switcher */}
              {showDaysFilter && (
                <div className="flex items-center rounded-lg border border-white/[0.08] bg-[#0c0e16] p-0.5 text-xs font-semibold">
                  {[7, 30, 90].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDays(d)}
                      className={`rounded-md px-2.5 py-1 transition ${
                        days === d
                          ? "bg-indigo-600 text-white"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      {d}D
                    </button>
                  ))}
                </div>
              )}

              {/* Instant Sync Button */}
              <button
                type="button"
                onClick={triggerSync}
                title="Sync now"
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-[#0c0e16] px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-white/20 hover:text-white"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sync</span>
              </button>
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="mx-auto w-full max-w-[1680px] px-4 py-5 sm:px-6 lg:px-7">
          {children}
        </main>
      </div>
    </div>
  );
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const [authChecking, setAuthChecking] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [passwordConfigured, setPasswordConfigured] = useState(true);
  const [passwordInput, setPasswordInput] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/admin/auth", { cache: "no-store" })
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
        throw new Error(data?.error || "Authentication failed.");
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

  const handleLogout = useCallback(async () => {
    await fetch("/api/admin/auth", { method: "DELETE" }).catch(() => {});
    setAuthenticated(false);
  }, []);

  const handleUnauthorized = useCallback(() => {
    setAuthenticated(false);
  }, []);

  if (authChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#08090e] text-slate-300">
        <div className="flex items-center gap-2.5 text-sm font-medium">
          <Loader2 className="h-4 w-4 animate-spin text-indigo-400" />
          <span>Loading Toolix CRM...</span>
        </div>
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#08090e] px-4 py-12 text-slate-100">
        <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#0c0e16] p-6 shadow-2xl">
          <div className="flex items-center justify-between">
            <Link
              href="/"
              className="text-xs font-medium text-slate-400 hover:text-white"
            >
              ← Public App
            </Link>
            <span className="inline-flex items-center gap-1 rounded-md border border-indigo-400/30 bg-indigo-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-indigo-300">
              <Radio className="h-3 w-3" />
              Admin CRM
            </span>
          </div>

          <div className="mt-5 flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04]">
            <Lock className="h-5 w-5 text-indigo-400" />
          </div>

          <h1 className="mt-4 text-lg font-bold text-white">
            Developer Console Login
          </h1>
          <p className="mt-1 text-xs text-slate-400">
            Sign in to view real-time analytics, visitor IPs, error logs, and
            engine settings.
          </p>

          {!passwordConfigured && (
            <div className="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
              <code>ADMIN_PASSWORD</code> is not configured in environment
              variables.
            </div>
          )}

          {authError && (
            <div className="mt-4 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
              {authError}
            </div>
          )}

          <form onSubmit={handleLogin} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="crm-password"
                className="block text-xs font-medium text-slate-300"
              >
                Admin Password
              </label>
              <div className="relative mt-1.5">
                <input
                  id="crm-password"
                  type={showPassword ? "text" : "password"}
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  disabled={!passwordConfigured || authLoading}
                  placeholder="Enter password"
                  autoComplete="current-password"
                  className="w-full rounded-lg border border-white/10 bg-[#08090e] px-3.5 py-2.5 pr-10 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                  aria-label="Toggle password visibility"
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
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-50"
            >
              {authLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" />
                  <span>Sign In to Console</span>
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <AdminProvider onLogout={handleLogout} onUnauthorized={handleUnauthorized}>
      <InnerCrmFrame>{children}</InnerCrmFrame>
    </AdminProvider>
  );
}
