"use client";

import React from "react";
import {
  Code2,
  Globe,
  ExternalLink,
  Terminal,
  CheckCircle2,
  ArrowUpRight,
} from "lucide-react";

const DEVELOPER_SKILLS = [
  "Next.js & React",
  "TypeScript & JavaScript",
  "Node.js & Express.js",
  "MongoDB & Full Stack",
  "MERN Stack Architecture",
  "Tailwind CSS & Modern UI/UX",
  "RESTful APIs & Streaming",
  "Cloud & Vercel Deployment",
];

export function FeaturesAndFaq() {
  return (
    <>
      {/* Developer Credit & Creator Spotlight Section */}
      <section
        id="developer"
        aria-labelledby="developer-credit-heading"
        itemScope
        itemType="https://schema.org/Person"
        className="relative mx-auto w-full max-w-6xl scroll-mt-20 px-4 py-16 sm:px-6 lg:px-8"
      >
        <div className="relative overflow-hidden rounded-3xl border border-violet-500/30 bg-gradient-to-br from-[#0d101d]/95 via-[#090c16]/95 to-[#0b1320]/95 p-6 shadow-2xl shadow-violet-950/30 backdrop-blur-2xl sm:p-10 lg:p-12">
          {/* Decorative Ambient Glow */}
          <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-violet-600/20 blur-[90px]" />
          <div className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-cyan-500/15 blur-[90px]" />

          <div className="relative z-10 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
            {/* Left Column: Developer Bio, Attribution & Links (7 cols) */}
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3.5 py-1 text-xs font-semibold text-cyan-300">
                <Code2 className="h-3.5 w-3.5" />
                <span>Creator & Lead Software Engineer</span>
              </div>

              <h2
                id="developer-credit-heading"
                className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-4xl"
              >
                Designed & Engineered by{" "}
                <a
                  href="https://tonmoysarker.com/"
                  target="_blank"
                  rel="author external"
                  itemProp="url"
                  className="bg-gradient-to-r from-violet-400 via-cyan-300 to-sky-400 bg-clip-text text-transparent underline decoration-cyan-400/30 underline-offset-8 transition hover:decoration-cyan-300"
                >
                  <span itemProp="name">Tonmoy Sarker</span>
                </a>
              </h2>

              <p
                itemProp="description"
                className="mt-4 text-sm leading-relaxed text-slate-300 sm:text-base"
              >
                <strong className="font-semibold text-white">
                  Tonmoy Sarker
                </strong>{" "}
                is a{" "}
                <span itemProp="jobTitle" className="font-medium text-cyan-300">
                  Full Stack & MERN Stack Web Developer
                </span>{" "}
                with 3+ years of hands-on experience building high-performance,
                responsive, and scalable web applications. He created{" "}
                <a
                  href="https://tool.tonmoy.app/"
                  className="font-medium text-violet-300 hover:underline"
                >
                  Toolix (tool.tonmoy.app)
                </a>{" "}
                to provide creators, developers, and everyday users with a fast,
                ad-free universal media downloader powered by modern Next.js and
                server-side streaming architecture.
              </p>

              {/* Tech Stack & Expertise Pills */}
              <div className="mt-6">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Core Engineering Expertise & Stack
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {DEVELOPER_SKILLS.map((skill) => (
                    <span
                      key={skill}
                      itemProp="knowsAbout"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-slate-200"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                      {skill}
                    </span>
                  ))}
                </div>
              </div>

              {/* Action Buttons Linking to tonmoysarker.com & GitHub Profile */}
              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <a
                  href="https://tonmoysarker.com/"
                  target="_blank"
                  rel="author external"
                  className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-violet-600 via-indigo-600 to-cyan-500 px-6 py-3.5 text-sm font-bold text-white shadow-xl shadow-violet-600/25 transition hover:brightness-110"
                >
                  <Globe className="h-4 w-4" />
                  <span>Visit Portfolio — tonmoysarker.com</span>
                  <ArrowUpRight className="h-4 w-4" />
                </a>

                <a
                  href="https://github.com/TonmoySarker-BD"
                  target="_blank"
                  rel="me external"
                  className="inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-white/[0.05] px-5 py-3.5 text-sm font-semibold text-slate-200 transition hover:border-white/25 hover:bg-white/[0.1] hover:text-white"
                >
                  <Terminal className="h-4 w-4 text-cyan-400" />
                  <span>GitHub (@TonmoySarker-BD)</span>
                  <ExternalLink className="h-3.5 w-3.5 opacity-75" />
                </a>
              </div>
            </div>

            {/* Right Column: Developer Portrait Image Card (5 cols) */}
            <div className="lg:col-span-5">
              <a
                href="https://tonmoysarker.com/"
                target="_blank"
                rel="author external"
                className="group relative mx-auto block max-w-sm overflow-hidden rounded-3xl border border-white/15 bg-[#060811]/90 p-3 shadow-2xl transition-all duration-300 hover:-translate-y-1 hover:border-cyan-400/40"
              >
                <div className="relative aspect-[4/4.2] w-full overflow-hidden rounded-2xl bg-gradient-to-br from-violet-900/40 via-slate-900 to-cyan-900/40">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/tonmoy-sarker.jpg"
                    alt="Tonmoy Sarker — Full Stack Web Developer (tonmoysarker.com)"
                    itemProp="image"
                    className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
                  />

                  {/* Subtle Gradient Overlay */}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#060811] via-[#060811]/20 to-transparent" />

                  {/* Top Left Portfolio Logo Badge */}
                  <div className="absolute top-3.5 left-3.5 flex h-9 w-9 items-center justify-center rounded-xl border border-white/20 bg-black/75 p-1.5 backdrop-blur-md">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/logo.png"
                      alt="Tonmoy Sarker Logo"
                      className="h-full w-full object-contain"
                    />
                  </div>

                  {/* Top Right Status Badge */}
                  <div className="absolute top-3.5 right-3.5 inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-black/75 px-3 py-1 text-[11px] font-semibold text-emerald-300 backdrop-blur-md">
                    <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                    Available
                  </div>

                  {/* Bottom Info Overlay Inside Image Card */}
                  <div className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-3 rounded-2xl border border-white/15 bg-black/80 p-4 backdrop-blur-xl">
                    <div>
                      <h3 className="text-lg font-extrabold text-white">
                        Tonmoy Sarker
                      </h3>
                      <p className="text-xs font-medium text-cyan-300">
                        Full Stack Web Developer
                      </p>
                      <p className="mt-1 flex items-center gap-1 text-[11px] text-slate-300">
                        <span>tonmoysarker.com</span>
                        <ExternalLink className="h-3 w-3 text-violet-400" />
                      </p>
                    </div>

                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-cyan-500 text-white shadow-lg transition-transform group-hover:scale-110">
                      <ArrowUpRight className="h-5 w-5" />
                    </div>
                  </div>
                </div>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* SEO & Developer Attribution Footer */}
      <footer className="mt-auto border-t border-white/10 bg-[#05060a] py-12">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-8 border-b border-white/[0.08] pb-8 md:grid-cols-3">
            {/* Brand & SEO Summary */}
            <div>
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-500/30 bg-[#090b12] p-1">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/logo.png"
                    alt="Toolix Logo"
                    className="h-full w-full object-contain"
                  />
                </div>
                <span className="text-lg font-bold text-white">Toolix</span>
                <span className="rounded border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-slate-400">
                  tool.tonmoy.app
                </span>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-slate-400">
                Free universal 4K MP4 video and 320kbps MP3 audio downloader for
                YouTube, Facebook, Instagram Reels, TikTok, X (Twitter),
                SoundCloud, Vimeo, Reddit, and 1,000+ platforms.
              </p>
            </div>

            {/* Quick Navigation & AI Index Links */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Navigation & AI Discovery
              </h3>
              <ul className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-400">
                <li>
                  <a href="#downloader" className="hover:text-white">
                    Video Downloader
                  </a>
                </li>
                <li>
                  <a href="#platforms" className="hover:text-white">
                    Supported Sites
                  </a>
                </li>
                <li>
                  <a href="#developer" className="hover:text-white">
                    Developer Credit
                  </a>
                </li>
                <li>
                  <a
                    href="https://tonmoysarker.com/"
                    target="_blank"
                    rel="author external"
                    className="hover:text-cyan-300"
                  >
                    Developer Portfolio
                  </a>
                </li>
                <li>
                  <a href="/llms.txt" className="hover:text-cyan-300">
                    AI Agents (llms.txt)
                  </a>
                </li>
                <li>
                  <a href="/sitemap.xml" className="hover:text-cyan-300">
                    XML Sitemap
                  </a>
                </li>
              </ul>
            </div>

            {/* Developer Credit Column */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Developer & Portfolio
              </h3>
              <p className="mt-3 text-xs leading-relaxed text-slate-400">
                Designed, built, and maintained by{" "}
                <a
                  href="https://tonmoysarker.com/"
                  target="_blank"
                  rel="author external"
                  className="font-semibold text-white hover:text-cyan-300 hover:underline"
                >
                  Tonmoy Sarker
                </a>{" "}
                — Full Stack & MERN Stack Web Developer.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-3 text-xs font-semibold">
                <a
                  href="https://tonmoysarker.com/"
                  target="_blank"
                  rel="author external"
                  className="inline-flex items-center gap-1 text-cyan-400 hover:underline"
                >
                  <span>https://tonmoysarker.com/</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
                <span className="text-slate-600">•</span>
                <a
                  href="https://github.com/TonmoySarker-BD"
                  target="_blank"
                  rel="me external"
                  className="inline-flex items-center gap-1 text-violet-400 hover:underline"
                >
                  <span>GitHub (@TonmoySarker-BD)</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-col items-center justify-between gap-3 text-center text-xs text-slate-500 sm:flex-row sm:text-left">
            <p>
              © {new Date().getFullYear()} Toolix (
              <a
                href="https://tool.tonmoy.app/"
                className="text-slate-400 hover:text-white"
              >
                tool.tonmoy.app
              </a>
              ). Crafted by{" "}
              <a
                href="https://tonmoysarker.com/"
                target="_blank"
                rel="author external"
                className="font-semibold text-slate-300 hover:text-cyan-300 hover:underline"
              >
                Tonmoy Sarker
              </a>
              .
            </p>
            <p>
              For personal & educational archival use. Respect creator rights on
              all platforms.
            </p>
          </div>
        </div>
      </footer>
    </>
  );
}
