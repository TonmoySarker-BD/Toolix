import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Toolix — Universal Video & Audio Downloader (YouTube, Facebook, Instagram, TikTok)",
  description:
    "Download 4K, 1080p HD videos and 320kbps MP3 audio from YouTube, Facebook, Instagram Reels, TikTok, X (Twitter), SoundCloud, Vimeo, and 1,000+ platforms.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#06070b] text-slate-100 antialiased selection:bg-violet-500/30 selection:text-violet-200">
        {children}
      </body>
    </html>
  );
}
