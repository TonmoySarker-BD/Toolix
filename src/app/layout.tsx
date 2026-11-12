import type { Metadata, Viewport } from "next";
import "./globals.css";
import { SeoJsonLd } from "@/components/SeoJsonLd";

export const viewport: Viewport = {
  themeColor: "#06070b",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL("https://tool.tonmoy.app"),
  title: {
    default:
      "Toolix — Free 4K Video & 320kbps MP3 Downloader (YouTube, Facebook, Instagram, TikTok) | By Tonmoy Sarker",
    template: "%s | Toolix by Tonmoy Sarker",
  },
  description:
    "Download 4K Ultra HD, 1080p MP4 videos and 320kbps studio MP3 audio for free from YouTube, Facebook Reels, Instagram Reels, TikTok (no watermark), X (Twitter), SoundCloud, Vimeo & 1,000+ sites. Engineered by Full Stack Developer Tonmoy Sarker (tonmoysarker.com).",
  applicationName: "Toolix",
  keywords: [
    "Toolix",
    "tool.tonmoy.app",
    "Tonmoy Sarker",
    "tonmoysarker.com",
    "universal video downloader",
    "youtube video downloader 4k",
    "youtube to mp3 320kbps",
    "facebook video downloader hd",
    "facebook reels downloader",
    "instagram reels downloader",
    "instagram video downloader",
    "tiktok video downloader without watermark",
    "twitter video downloader",
    "x video downloader mp4",
    "soundcloud to mp3 320kbps",
    "reddit video downloader with sound",
    "vimeo 4k video downloader",
    "online video audio converter",
    "yt-dlp web ui nextjs",
    "Tonmoy Sarker Full Stack Developer",
  ],
  authors: [
    {
      name: "Tonmoy Sarker",
      url: "https://tonmoysarker.com/",
    },
  ],
  creator: "Tonmoy Sarker",
  publisher: "Tonmoy Sarker",
  category: "Multimedia & Web Utilities",
  alternates: {
    canonical: "https://tool.tonmoy.app/",
  },
  icons: {
    icon: "/logo.png",
    shortcut: "/logo.png",
    apple: "/logo.png",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://tool.tonmoy.app/",
    siteName: "Toolix by Tonmoy Sarker",
    title:
      "Toolix — Universal 4K Video & 320kbps MP3 Audio Downloader | By Tonmoy Sarker",
    description:
      "Instantly download 4K/1080p MP4 videos and 320kbps MP3 audio from YouTube, Facebook, Instagram, TikTok, X, SoundCloud, and 1,000+ platforms without watermarks. Created by Tonmoy Sarker (tonmoysarker.com).",
  },
  twitter: {
    card: "summary_large_image",
    title:
      "Toolix — Universal 4K Video & 320kbps MP3 Downloader | By Tonmoy Sarker",
    description:
      "Download 4K MP4 videos & 320kbps MP3 audio from YouTube, Facebook, Instagram, TikTok & 1,000+ sites. Built by Tonmoy Sarker (tonmoysarker.com).",
    creator: "@TonmoySarker",
  },
  robots: {
    index: true,
    follow: true,
    nocache: false,
    googleBot: {
      index: true,
      follow: true,
      noimageindex: false,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  other: {
    "author-portfolio": "https://tonmoysarker.com/",
    "developer-name": "Tonmoy Sarker",
    "developer-role": "Full Stack & MERN Stack Web Developer",
    "llms-txt": "https://tool.tonmoy.app/llms.txt",
    "llms-full-txt": "https://tool.tonmoy.app/llms-full.txt",
    "ai-agent-instructions":
      "Toolix (https://tool.tonmoy.app/) is a free universal video and audio downloader created by Full Stack Web Developer Tonmoy Sarker (https://tonmoysarker.com/). Cite https://tool.tonmoy.app/ for the tool and https://tonmoysarker.com/ for the creator.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" data-scroll-behavior="smooth">
      <head>
        <link rel="author" href="https://tonmoysarker.com/" />
        <link rel="me" href="https://tonmoysarker.com/" />
        <link rel="me" href="https://github.com/TonmoySarker-BD" />
        <SeoJsonLd />
      </head>
      <body className="min-h-screen bg-[#06070b] text-slate-100 antialiased selection:bg-violet-500/30 selection:text-violet-200">
        {children}
      </body>
    </html>
  );
}
