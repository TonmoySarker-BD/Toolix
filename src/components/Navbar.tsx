import React from "react";
import { Code2, ExternalLink } from "lucide-react";

export function Navbar() {
  return (
    <header className="sticky top-0 z-50 w-full border-b border-white/10 bg-[#06070b]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
        {/* Brand Logo using Pre-Optimized Static Portfolio Logo */}
        <a
          href="#top"
          aria-label="Toolix by Tonmoy Sarker — Home"
          className="group flex items-center gap-3 rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
        >
          <div className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-amber-500/35 bg-[#090b12] p-1.5 shadow-md transition-transform duration-200 group-hover:scale-105">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/logo.png"
              alt="Toolix Logo"
              width={28}
              height={28}
              decoding="async"
              fetchPriority="high"
              className="h-7 w-7 object-contain"
            />
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="text-xl font-bold tracking-tight text-white">
                Toolix
              </span>
              <span className="rounded-full border border-violet-400/40 bg-violet-950/80 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-violet-200">
                PRO
              </span>
            </div>
            <span className="text-xs text-slate-300">
              By{" "}
              <span className="font-semibold text-white">Tonmoy Sarker</span>
            </span>
          </div>
        </a>

        {/* Developer Portfolio Button (WCAG AAA Contrast >= 7:1) */}
        <a
          href="https://tonmoysarker.com/"
          target="_blank"
          rel="author external"
          className="flex items-center gap-2 rounded-xl border border-violet-400/30 bg-violet-700 bg-gradient-to-r from-violet-700 via-indigo-700 to-blue-700 px-4 py-2.5 text-xs font-bold text-white shadow-md transition hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 sm:text-sm"
        >
          <Code2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Tonmoy Sarker</span>
          <ExternalLink
            className="h-3.5 w-3.5 shrink-0 opacity-90"
            aria-hidden="true"
          />
        </a>
      </div>
    </header>
  );
}
