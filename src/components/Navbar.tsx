"use client";

import React from "react";
import { Code2, ExternalLink } from "lucide-react";

export function Navbar() {
  return (
    <header className="sticky top-0 z-50 w-full border-b border-white/[0.08] bg-[#06070b]/80 backdrop-blur-2xl">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
        {/* Brand Logo using Portfolio Logo */}
        <a
          href="#top"
          className="group flex items-center gap-3 focus:outline-none"
        >
          <div className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-amber-500/30 bg-[#090b12]/90 p-1.5 shadow-lg shadow-amber-500/10 transition-transform duration-300 group-hover:scale-105">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.png"
              alt="Toolix by Tonmoy Sarker Logo"
              className="h-full w-full object-contain"
            />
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

        {/* Developer Portfolio Button */}
        <a
          href="https://tonmoysarker.com/"
          target="_blank"
          rel="author external"
          title="Visit Tonmoy Sarker — Full Stack Web Developer Portfolio"
          className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 px-4 py-2 text-xs font-semibold text-white shadow-md shadow-violet-600/20 transition hover:brightness-110 sm:text-sm"
        >
          <Code2 className="h-4 w-4" />
          <span>Tonmoy Sarker</span>
          <ExternalLink className="h-3.5 w-3.5 opacity-85" />
        </a>
      </div>
    </header>
  );
}
