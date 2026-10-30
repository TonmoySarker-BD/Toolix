import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Toolix — Universal Video & Audio Downloader by Tonmoy Sarker",
    short_name: "Toolix",
    description:
      "Free universal 4K video and 320kbps MP3 audio downloader for YouTube, Facebook, Instagram, TikTok, X (Twitter), SoundCloud, Vimeo, and 1,000+ platforms. Developed by Tonmoy Sarker (tonmoysarker.com).",
    start_url: "/",
    display: "standalone",
    background_color: "#06070b",
    theme_color: "#7c3aed",
    categories: ["multimedia", "utilities", "productivity"],
    icons: [
      {
        src: "/favicon.ico",
        sizes: "any",
        type: "image/x-icon",
      },
    ],
  };
}
