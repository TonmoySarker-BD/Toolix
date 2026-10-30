"use client";

import React, { useState } from "react";
import {
  ChevronDown,
  Download,
  Cpu,
  Music,
  Film,
  Sparkles,
  Lock,
  Gauge,
  Link2,
  Sliders,
} from "lucide-react";

const FAQS = [
  {
    q: "How does Toolix download 1080p and 4K YouTube videos with sound?",
    a: "Platforms like YouTube, Reddit, and Facebook store high-definition video (1080p, 1440p, 4K) and audio as separate DASH streams. Toolix uses its built-in yt-dlp + FFmpeg engine to fetch both the highest-bitrate video and audio tracks and seamlessly merge them into a single playable MP4 file before sending it to your browser.",
  },
  {
    q: "Can I extract MP3 audio from Instagram Reels, TikTok, or YouTube Shorts?",
    a: "Yes! After pasting any link and clicking Fetch Media, switch to the 'Audio (MP3 / WAV)' tab. You can download audio in 320 kbps Studio MP3, 192 kbps MP3, 128 kbps MP3, Original M4A (AAC), Lossless WAV, or Opus.",
  },
  {
    q: "What platforms are supported besides YouTube, Facebook, and Instagram?",
    a: "Because Toolix is powered by an auto-managed yt-dlp engine, it supports over 1,000 websites out of the box—including TikTok, X (Twitter), SoundCloud, Vimeo, Reddit, Twitch Clips, Pinterest, Dailymotion, LinkedIn, Bilibili, Bandcamp, and more.",
  },
  {
    q: "Does Toolix require me to install yt-dlp or FFmpeg manually?",
    a: "No manual setup is needed. Toolix automatically manages the standalone yt-dlp binary inside the project's local .bin folder and bundles static FFmpeg for zero-config HD video muxing and MP3 audio conversion.",
  },
  {
    q: "Why did a private Facebook or Instagram video fail to extract?",
    a: "Toolix respects platform privacy and accesses publicly viewable links without requiring you to log in. Make sure the video, Reel, or post is set to Public before pasting the link.",
  },
];

export function FeaturesAndFaq() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <>
      {/* How It Works + Advanced Features Section */}
      <section
        id="features"
        className="relative mx-auto w-full max-w-6xl scroll-mt-20 px-4 py-16 sm:px-6 lg:px-8"
      >
        {/* 3-Step Workflow */}
        <div className="rounded-3xl border border-white/10 bg-gradient-to-b from-white/[0.04] to-white/[0.01] p-6 backdrop-blur-xl sm:p-10">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-bold uppercase tracking-widest text-violet-400">
              Effortless Workflow
            </span>
            <h2 className="mt-2 text-2xl font-extrabold text-white sm:text-3xl">
              Download Any Video or Audio in 3 Simple Steps
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              {
                step: "01",
                icon: Link2,
                title: "Copy & Paste Link",
                desc: "Copy the URL of any video, Reel, Short, or audio track from YouTube, Facebook, Instagram, TikTok, or X and paste it into Toolix.",
                accent: "from-violet-500 to-indigo-500",
              },
              {
                step: "02",
                icon: Sliders,
                title: "Choose Quality or MP3",
                desc: "Preview the media thumbnail and duration, then select your desired Video resolution (4K, 1440p, 1080p, 720p) or Audio format (320kbps MP3, M4A, WAV).",
                accent: "from-cyan-500 to-blue-500",
              },
              {
                step: "03",
                icon: Download,
                title: "Instant Mux & Save",
                desc: "Toolix merges the video and audio streams in real time and streams the completed file straight to your device's Downloads folder.",
                accent: "from-emerald-500 to-teal-500",
              },
            ].map((item) => (
              <div
                key={item.step}
                className="relative rounded-2xl border border-white/10 bg-[#080a12]/90 p-6"
              >
                <div className="flex items-center justify-between">
                  <div
                    className={`flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${item.accent} text-white shadow-lg`}
                  >
                    <item.icon className="h-5 w-5" />
                  </div>
                  <span className="font-mono text-2xl font-black text-white/15">
                    {item.step}
                  </span>
                </div>
                <h3 className="mt-5 text-base font-bold text-white">
                  {item.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-400">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Technical Capabilities Grid */}
        <div className="mt-16 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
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
              desc: "Automatically downloads and verifies the official standalone yt-dlp binary on first run—zero external API subscriptions or rate limits.",
              badge: "Self-Hosted",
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
            <div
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
            </div>
          ))}
        </div>
      </section>

      {/* FAQ Section */}
      <section
        id="faq"
        className="relative mx-auto w-full max-w-4xl scroll-mt-20 px-4 py-16 sm:px-6 lg:px-8"
      >
        <div className="text-center">
          <span className="text-xs font-bold uppercase tracking-widest text-cyan-400">
            Questions & Answers
          </span>
          <h2 className="mt-2 text-3xl font-extrabold text-white">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="mt-8 space-y-3">
          {FAQS.map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div
                key={item.q}
                className="overflow-hidden rounded-2xl border border-white/10 bg-[#0b0e18]/90 backdrop-blur-xl"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  className="flex w-full items-center justify-between px-5 py-4 text-left text-sm font-bold text-white transition hover:bg-white/[0.03] sm:text-base"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${
                      isOpen ? "rotate-180 text-violet-400" : ""
                    }`}
                  />
                </button>
                {isOpen && (
                  <div className="border-t border-white/[0.06] px-5 py-4 text-xs leading-relaxed text-slate-300 sm:text-sm">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-white/10 bg-[#05060a] py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-center sm:flex-row sm:px-6 sm:text-left lg:px-8">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-violet-600 to-cyan-500 text-white">
              <Download className="h-4 w-4" />
            </div>
            <span className="text-base font-bold text-white">Toolix</span>
            <span className="text-xs text-slate-500">
              • Universal Video & Audio Downloader
            </span>
          </div>

          <p className="text-xs text-slate-500">
            For personal & educational archival use. Respect copyright and
            creator rights on all platforms.
          </p>
        </div>
      </footer>
    </>
  );
}
