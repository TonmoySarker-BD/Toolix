"use client";

import React from "react";
import {
  Download,
  History,
  Cpu,
  CheckCircle2,
  Loader2,
  Code2,
  ExternalLink,
} from "lucide-react";
import { EngineStatus } from "@/lib/types";

interface NavbarProps {
  engineStatus: EngineStatus | null;
  initializingEngine: boolean;
  onInitEngine: () => void;
  historyCount: number;
  onScrollToHistory: () => void;
}

export function Navbar({
  engineStatus,
  initializingEngine,
  onInitEngine,
  historyCount,
  onScrollToHistory,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-50 w-full border-b border-white/[0.08] bg-[#06070b]/80 backdrop-blur-2xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
        {/* Brand Logo */}
        <a
          href="#top"
          className="group flex items-center gap-3 focus:outline-none"
        >
          <div className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 via-indigo-600 to-cyan-500 p-[1px] shadow-lg shadow-violet-600/25 transition-transform duration-300 group-hover:scale-105">
            <div className="flex h-full w-full items-center justify-center rounded-[11px] bg-[#090b12]/90">
              <Download className="h-5 w-5 text-cyan-400 transition-transform duration-300 group-hover:translate-y-0.5" />
            </div>
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="bg-gradient-to-r from-white via-slate-100 to-slate-300 bg-clip-text text-xl font-bold tracking-tight text-transparent">
                Toolix
              </span>
              <span className="rounded-full border border-violet-500/30 bg-violet-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-violet-300">
                PRO
              </span>
            </div>
            <span className="text-[11px] text-slate-400">
              By{" "}
              <span className="font-medium text-slate-300">Tonmoy Sarker</span>
            </span>
          </div>
        </a>

        {/* Navigation Links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden items-center gap-7 text-sm font-medium text-slate-300 md:flex"
        >
          <a
            href="#downloader"
            className="transition-colors hover:text-white"
          >
            Downloader
          </a>
          <a
            href="#platforms"
            className="transition-colors hover:text-white"
          >
            Supported Sites
          </a>
          <a
            href="#features"
            className="transition-colors hover:text-white"
          >
            Capabilities
          </a>
          <a
            href="#developer"
            className="transition-colors hover:text-white"
          >
            Developer
          </a>
        </nav>

        {/* Engine Status, History & Developer Portfolio Link */}
        <div className="flex items-center gap-2.5 sm:gap-3">
          {engineStatus?.ready ? (
            <div
              title={`yt-dlp ${engineStatus.ytDlpVersion || "ready"} ${
                engineStatus.ffmpegInstalled ? "+ FFmpeg 4K Muxer Active" : ""
              }`}
              className="hidden items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300 sm:flex"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              <span>Engine Ready</span>
              {engineStatus.ffmpegInstalled && (
                <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] text-emerald-200">
                  FFmpeg HD
                </span>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={onInitEngine}
              disabled={initializingEngine}
              className="flex items-center gap-2 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-300 transition hover:bg-amber-500/20 disabled:opacity-60"
            >
              {initializingEngine ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-400" />
                  <span>Setting up yt-dlp...</span>
                </>
              ) : (
                <>
                  <Cpu className="h-3.5 w-3.5 text-amber-400" />
                  <span>Initialize Engine</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={onScrollToHistory}
            className="relative flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:border-white/20 hover:bg-white/[0.08]"
          >
            <History className="h-4 w-4 text-violet-400" />
            <span className="hidden sm:inline">History</span>
            {historyCount > 0 && (
              <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-violet-500 px-1 text-[10px] font-bold text-white">
                {historyCount}
              </span>
            )}
          </button>

          <a
            href="https://tonmoysarker.com/"
            target="_blank"
            rel="author external"
            title="Visit Tonmoy Sarker — Full Stack Web Developer Portfolio"
            className="hidden items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 px-3.5 py-2 text-xs font-semibold text-white shadow-md shadow-violet-600/20 transition hover:brightness-110 lg:flex"
          >
            <Code2 className="h-3.5 w-3.5" />
            <span>Tonmoy Sarker</span>
            <ExternalLink className="h-3 w-3 opacity-80" />
          </a>
        </div>
      </div>
    </header>
  );
}
