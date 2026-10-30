"use client";

import React from "react";
import {
  Download,
  Cpu,
  Music,
  Film,
  Sparkles,
  Lock,
  Gauge,
  Code2,
  Globe,
  ExternalLink,
  Layers,
  Terminal,
  Award,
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
      {/* Technical Capabilities Grid */}
      <section
        id="features"
        aria-labelledby="capabilities-heading"
        className="relative mx-auto w-full max-w-6xl scroll-mt-20 px-4 py-14 sm:px-6 lg:px-8"
      >
        <div className="mx-auto max-w-3xl text-center">
          <span className="text-xs font-bold uppercase tracking-widest text-violet-400">
            High-Performance Media Engine
          </span>
          <h2
            id="capabilities-heading"
            className="mt-2 text-3xl font-extrabold tracking-tight text-white sm:text-4xl"
          >
            Built for{" "}
            <span className="bg-gradient-to-r from-violet-400 via-cyan-300 to-emerald-400 bg-clip-text text-transparent">
              Uncompromised 4K & Studio Audio
            </span>
          </h2>
          <p className="mt-3 text-sm text-slate-400 sm:text-base">
            Engineered to extract adaptive UHD video streams and high-bitrate
            audio tracks across 1,000+ global media networks.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {[
            {
              icon: Film,
              title: "True 4K & 60fps Video Muxing",
              desc: "Unlike basic downloaders capped at 360p or 720p, Toolix combines high-bitrate adaptive video streams with AAC audio for true 1080p, 2K, and 4K MP4 output.",
              badge: "UHD Video",
            },
            {
              icon: Music,
              title: "Studio-Grade Audio Transcoding",
              desc: "Convert music videos, podcasts, DJ sets, and Reels into 320kbps MP3, original M4A, uncompressed WAV, or high-efficiency Opus audio.",
              badge: "Audio Engine",
            },
            {
              icon: Cpu,
              title: "Self-Managed yt-dlp Core",
              desc: "Automatically manages the standalone yt-dlp binary and static FFmpeg pipeline for fast, reliable extraction across 1,000+ platforms.",
              badge: "Universal Core",
            },
            {
              icon: Gauge,
              title: "Smart Vertical Video Detection",
              desc: "Properly recognizes 9:16 vertical resolutions for Instagram Reels, YouTube Shorts, and TikTok videos so 1080×1920 clips download in Full HD.",
              badge: "Reels & Shorts",
            },
            {
              icon: Sparkles,
              title: "CORS-Safe Media Previews",
              desc: "Built-in image proxy renders restricted Instagram, Facebook, and TikTok thumbnails reliably alongside duration, view counts, and creator links.",
              badge: "Rich Preview",
            },
            {
              icon: Lock,
              title: "Privacy-First Local History",
              desc: "Your recent download history stays strictly inside your browser's localStorage. Temporary muxing files on the server are wiped immediately after streaming.",
              badge: "Zero Tracking",
            },
          ].map((feat) => (
            <article
              key={feat.title}
              className="flex flex-col justify-between rounded-2xl border border-white/10 bg-white/[0.02] p-6 backdrop-blur-lg transition hover:border-violet-500/30"
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-violet-500/30 bg-violet-500/10 text-violet-300">
                    <feat.icon className="h-5 w-5" />
                  </div>
                  <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                    {feat.badge}
                  </span>
                </div>
                <h3 className="mt-4 text-base font-bold text-white">
                  {feat.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-400">
                  {feat.desc}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>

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
                <span itemProp="jobTitle" className="text-cyan-300 font-medium">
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

              {/* Action Buttons Linking to tonmoysarker.com */}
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

            {/* Right Column: Developer Profile Highlight Card (5 cols) */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-white/15 bg-[#060811]/90 p-6 shadow-xl">
                <div className="flex items-center justify-between border-b border-white/10 pb-4">
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-13 w-13 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 via-indigo-600 to-cyan-500 text-lg font-black text-white shadow-lg shadow-violet-600/30">
                      TS
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-white">
                        Tonmoy Sarker
                      </h3>
                      <p className="text-xs font-medium text-cyan-400">
                        Full Stack Web Developer
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
                    <span className="h-2 w-2 rounded-full bg-emerald-400" />
                    Available
                  </span>
                </div>

                <dl className="mt-4 space-y-3 text-xs">
                  <div className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-2.5">
                    <dt className="flex items-center gap-2 text-slate-400">
                      <Globe className="h-4 w-4 text-violet-400" />
                      <span>Official Portfolio</span>
                    </dt>
                    <dd className="font-semibold text-white">
                      <a
                        href="https://tonmoysarker.com/"
                        target="_blank"
                        rel="author external"
                        className="flex items-center gap-1 text-cyan-300 hover:underline"
                      >
                        tonmoysarker.com
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </dd>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-2.5">
                    <dt className="flex items-center gap-2 text-slate-400">
                      <Layers className="h-4 w-4 text-cyan-400" />
                      <span>Product Domain</span>
                    </dt>
                    <dd className="font-semibold text-white">
                      <a
                        href="https://tool.tonmoy.app/"
                        className="flex items-center gap-1 text-violet-300 hover:underline"
                      >
                        tool.tonmoy.app
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </dd>
                  </div>

                  <div className="flex items-center justify-between rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-2.5">
                    <dt className="flex items-center gap-2 text-slate-400">
                      <Award className="h-4 w-4 text-amber-400" />
                      <span>Specialization</span>
                    </dt>
                    <dd className="font-semibold text-slate-200">
                      MERN & Next.js Full Stack
                    </dd>
                  </div>
                </dl>

                <div className="mt-5 rounded-xl border border-violet-500/20 bg-violet-500/10 p-3.5 text-xs leading-relaxed text-violet-200">
                  Looking for a custom SaaS platform, full-stack web
                  application, or modern React/Next.js solution? Connect with{" "}
                  <a
                    href="https://tonmoysarker.com/"
                    target="_blank"
                    rel="author external"
                    className="font-bold text-white underline decoration-violet-400 underline-offset-4 hover:text-cyan-300"
                  >
                    Tonmoy Sarker at tonmoysarker.com
                  </a>
                  .
                </div>
              </div>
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
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-violet-600 to-cyan-500 text-white">
                  <Download className="h-4 w-4" />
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
                  <a href="#features" className="hover:text-white">
                    4K & MP3 Engine
                  </a>
                </li>
                <li>
                  <a href="#developer" className="hover:text-white">
                    Developer Credit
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
                  href="https://github.com/TonmoySarker-BD/Toolix"
                  target="_blank"
                  rel="external"
                  className="inline-flex items-center gap-1 text-violet-400 hover:underline"
                >
                  <span>GitHub Repo</span>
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
