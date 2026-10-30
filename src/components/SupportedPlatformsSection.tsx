import React from "react";
import { PLATFORMS, FEATURED_PLATFORM_IDS } from "@/lib/platforms";
import { PlatformIcon } from "./PlatformIcons";
import { Check, Globe2 } from "lucide-react";

export function SupportedPlatformsSection() {
  return (
    <section
      id="platforms"
      aria-labelledby="platforms-heading"
      className="relative mx-auto w-full max-w-6xl scroll-mt-20 px-4 py-14 sm:px-6 lg:px-8"
    >
      <div className="mx-auto max-w-3xl text-center">
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-cyan-500/40 bg-cyan-950/80 px-3.5 py-1 text-xs font-semibold text-cyan-200">
          <Globe2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>1,000+ Supported Networks</span>
        </div>
        <h2
          id="platforms-heading"
          className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl"
        >
          One Universal Downloader for{" "}
          <span className="bg-gradient-to-r from-cyan-300 to-violet-300 bg-clip-text text-transparent">
            Every Social Platform
          </span>
        </h2>
        <p className="mt-3 text-sm text-slate-300 sm:text-base">
          Toolix automatically detects the platform from your link and extracts
          the highest available video resolution and original audio track.
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURED_PLATFORM_IDS.map((pid) => {
          const p = PLATFORMS[pid];
          return (
            <article
              key={pid}
              className="group relative overflow-hidden rounded-2xl border border-white/15 bg-[#0b0e18] p-5 transition-colors duration-200 hover:border-white/25"
            >
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${p.gradient} opacity-60`}
              />

              <div className="relative z-10">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div
                      className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 bg-[#06070b]"
                      style={{ color: p.color }}
                      aria-hidden="true"
                    >
                      <PlatformIcon platform={pid} className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-white">
                        {p.name}
                      </h3>
                      <p className="text-xs text-slate-300">{p.domains[0]}</p>
                    </div>
                  </div>

                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase ${p.badgeBg} ${p.badgeText}`}
                  >
                    Active
                  </span>
                </div>

                <p className="mt-3.5 text-xs leading-relaxed text-slate-200">
                  {p.tagline}
                </p>

                <div className="mt-4 flex flex-wrap gap-1.5">
                  {p.supportedTypes.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-[#06070b] px-2.5 py-1 text-[11px] font-medium text-slate-200"
                    >
                      <Check
                        className="h-3 w-3 text-emerald-400"
                        aria-hidden="true"
                      />
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
