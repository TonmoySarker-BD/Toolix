import React from "react";
import Image from "next/image";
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
    <section
      id="developer"
      aria-labelledby="developer-credit-heading"
      itemScope
      itemType="https://schema.org/Person"
      className="relative mx-auto w-full max-w-6xl scroll-mt-20 px-4 py-14 sm:px-6 lg:px-8"
    >
        <div className="relative overflow-hidden rounded-3xl border border-violet-500/35 bg-[#0a0d18] p-6 shadow-2xl sm:p-10 lg:p-12">
          <div className="relative z-10 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
            {/* Left Column: Developer Bio, Attribution & Links (7 cols) */}
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/40 bg-cyan-950/80 px-3.5 py-1 text-xs font-semibold text-cyan-200">
                <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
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
                  className="bg-gradient-to-r from-violet-300 via-cyan-200 to-sky-300 bg-clip-text text-transparent underline decoration-cyan-400/40 underline-offset-8 transition hover:decoration-cyan-300"
                >
                  <span itemProp="name">Tonmoy Sarker</span>
                </a>
              </h2>

              <p
                itemProp="description"
                className="mt-4 text-sm leading-relaxed text-slate-200 sm:text-base"
              >
                <strong className="font-semibold text-white">
                  Tonmoy Sarker
                </strong>{" "}
                is a{" "}
                <span itemProp="jobTitle" className="font-semibold text-cyan-200">
                  Full Stack & MERN Stack Web Developer
                </span>{" "}
                with 3+ years of hands-on experience building high-performance,
                responsive, and scalable web applications. He created{" "}
                <a
                  href="https://tool.tonmoy.app/"
                  className="font-semibold text-violet-200 underline decoration-violet-400/50 underline-offset-4 hover:text-white"
                >
                  Toolix (tool.tonmoy.app)
                </a>{" "}
                to provide creators, developers, and everyday users with a fast,
                ad-free universal media downloader powered by modern Next.js and
                server-side streaming architecture.
              </p>

              {/* Tech Stack & Expertise Pills */}
              <div className="mt-6">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Core Engineering Expertise & Stack
                </h3>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {DEVELOPER_SKILLS.map((skill) => (
                    <span
                      key={skill}
                      itemProp="knowsAbout"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-[#06070b] px-3 py-1.5 text-xs font-medium text-slate-200"
                    >
                      <CheckCircle2
                        className="h-3.5 w-3.5 text-emerald-400"
                        aria-hidden="true"
                      />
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
                  className="inline-flex items-center gap-2 rounded-2xl border border-violet-400/30 bg-violet-700 bg-gradient-to-r from-violet-700 via-indigo-700 to-blue-700 px-6 py-3.5 text-sm font-bold text-white shadow-lg transition hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
                >
                  <Globe className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Visit Portfolio — tonmoysarker.com</span>
                  <ArrowUpRight
                    className="h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                </a>

                <a
                  href="https://github.com/TonmoySarker-BD"
                  target="_blank"
                  rel="me external"
                  className="inline-flex items-center gap-2 rounded-2xl border border-white/20 bg-[#06070b] px-5 py-3.5 text-sm font-semibold text-slate-100 transition hover:border-white/35 hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
                >
                  <Terminal
                    className="h-4 w-4 shrink-0 text-cyan-300"
                    aria-hidden="true"
                  />
                  <span>GitHub (@TonmoySarker-BD)</span>
                  <ExternalLink
                    className="h-3.5 w-3.5 shrink-0 opacity-85"
                    aria-hidden="true"
                  />
                </a>
              </div>
            </div>

            {/* Right Column: Developer Portrait Image Card (5 cols) */}
            <div className="lg:col-span-5">
              <a
                href="https://tonmoysarker.com/"
                target="_blank"
                rel="author external"
                aria-label="Tonmoy Sarker — Full Stack Web Developer Portfolio (tonmoysarker.com)"
                className="group relative mx-auto block max-w-sm overflow-hidden rounded-3xl border border-white/15 bg-[#060811] p-3 shadow-2xl transition-transform duration-300 hover:-translate-y-1 hover:border-cyan-400/40"
              >
                <div className="relative aspect-[4/4.2] w-full overflow-hidden rounded-2xl bg-[#090c16]">
                  <Image
                    src="/tonmoy-sarker.jpg"
                    alt="Tonmoy Sarker — Full Stack Web Developer"
                    width={400}
                    height={420}
                    sizes="(max-width: 640px) 90vw, 384px"
                    itemProp="image"
                    className="h-full w-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
                  />

                  {/* Subtle Gradient Overlay */}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-[#060811] via-[#060811]/20 to-transparent"
                  />

                  {/* Top Left Portfolio Logo Badge */}
                  <div className="absolute top-3.5 left-3.5 flex h-9 w-9 items-center justify-center rounded-xl border border-white/20 bg-black/80 p-1.5">
                    <Image
                      src="/logo.png"
                      alt=""
                      width={24}
                      height={24}
                      aria-hidden="true"
                      className="h-6 w-6 object-contain"
                    />
                  </div>

                  {/* Top Right Status Badge */}
                  <div className="absolute top-3.5 right-3.5 inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-black/85 px-3 py-1 text-[11px] font-semibold text-emerald-200">
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 rounded-full bg-emerald-400"
                    />
                    <span>Available</span>
                  </div>

                  {/* Bottom Info Overlay Inside Image Card */}
                  <div className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-3 rounded-2xl border border-white/15 bg-black/85 p-4">
                    <div>
                      <p className="text-lg font-extrabold text-white">
                        Tonmoy Sarker
                      </p>
                      <p className="text-xs font-semibold text-cyan-200">
                        Full Stack Web Developer
                      </p>
                      <p className="mt-1 flex items-center gap-1 text-xs text-slate-200">
                        <span>tonmoysarker.com</span>
                        <ExternalLink
                          className="h-3 w-3 text-violet-300"
                          aria-hidden="true"
                        />
                      </p>
                    </div>

                    <div
                      aria-hidden="true"
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-violet-700 text-white shadow-lg transition-transform group-hover:scale-110"
                    >
                      <ArrowUpRight className="h-5 w-5" />
                    </div>
                  </div>
                </div>
              </a>
            </div>
          </div>
        </div>
      </section>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-white/10 bg-[#05060a] py-12">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <h2 className="sr-only">Site Footer & Developer Information</h2>
          <div className="grid grid-cols-1 gap-8 border-b border-white/10 pb-8 md:grid-cols-3">
            {/* Brand & SEO Summary */}
            <div>
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-500/35 bg-[#090b12] p-1">
                  <Image
                    src="/logo.png"
                    alt="Toolix Logo"
                    width={24}
                    height={24}
                    className="h-6 w-6 object-contain"
                  />
                </div>
                <span className="text-lg font-bold text-white">Toolix</span>
                <span className="rounded border border-white/15 bg-white/[0.06] px-2 py-0.5 text-[11px] font-medium text-slate-300">
                  tool.tonmoy.app
                </span>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-slate-300">
                Free universal 4K MP4 video and 320kbps MP3 audio downloader for
                YouTube, Facebook, Instagram Reels, TikTok, X (Twitter),
                SoundCloud, Vimeo, Reddit, and 1,000+ platforms.
              </p>
            </div>

            {/* Quick Navigation & AI Index Links */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                Navigation & AI Discovery
              </h3>
              <ul className="mt-3 grid grid-cols-2 gap-y-2.5 gap-x-4 text-xs font-medium text-slate-300">
                <li>
                  <a
                    href="#downloader"
                    className="inline-block py-1 hover:text-white"
                  >
                    Video Downloader
                  </a>
                </li>
                <li>
                  <a
                    href="#platforms"
                    className="inline-block py-1 hover:text-white"
                  >
                    Supported Sites
                  </a>
                </li>
                <li>
                  <a
                    href="#developer"
                    className="inline-block py-1 hover:text-white"
                  >
                    Developer Credit
                  </a>
                </li>
                <li>
                  <a
                    href="https://tonmoysarker.com/"
                    target="_blank"
                    rel="author external"
                    className="inline-block py-1 hover:text-cyan-200"
                  >
                    Developer Portfolio
                  </a>
                </li>
                <li>
                  <a
                    href="/llms.txt"
                    className="inline-block py-1 hover:text-cyan-200"
                  >
                    AI Agents (llms.txt)
                  </a>
                </li>
                <li>
                  <a
                    href="/sitemap.xml"
                    className="inline-block py-1 hover:text-cyan-200"
                  >
                    XML Sitemap
                  </a>
                </li>
              </ul>
            </div>

            {/* Developer Credit Column */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                Developer & Portfolio
              </h3>
              <p className="mt-3 text-xs leading-relaxed text-slate-300">
                Designed, built, and maintained by{" "}
                <a
                  href="https://tonmoysarker.com/"
                  target="_blank"
                  rel="author external"
                  className="font-semibold text-white underline decoration-white/30 underline-offset-4 hover:text-cyan-200"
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
                  className="inline-flex items-center gap-1 py-1 text-cyan-300 hover:underline"
                >
                  <span>https://tonmoysarker.com/</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
                <span className="text-slate-400" aria-hidden="true">
                  •
                </span>
                <a
                  href="https://github.com/TonmoySarker-BD"
                  target="_blank"
                  rel="me external"
                  className="inline-flex items-center gap-1 py-1 text-violet-300 hover:underline"
                >
                  <span>GitHub (@TonmoySarker-BD)</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-col items-center justify-between gap-3 text-center text-xs text-slate-300 sm:flex-row sm:text-left">
            <p>
              © {new Date().getFullYear()} Toolix (
              <a
                href="https://tool.tonmoy.app/"
                className="font-medium text-white hover:underline"
              >
                tool.tonmoy.app
              </a>
              ). Crafted by{" "}
              <a
                href="https://tonmoysarker.com/"
                target="_blank"
                rel="author external"
                className="font-semibold text-cyan-200 hover:underline"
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
  );
}
