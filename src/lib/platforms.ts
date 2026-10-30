export type PlatformId =
  | "youtube"
  | "facebook"
  | "instagram"
  | "tiktok"
  | "twitter"
  | "vimeo"
  | "soundcloud"
  | "reddit"
  | "twitch"
  | "pinterest"
  | "dailymotion"
  | "linkedin"
  | "bilibili"
  | "universal";

export interface PlatformConfig {
  id: PlatformId;
  name: string;
  shortName: string;
  tagline: string;
  color: string;
  gradient: string;
  borderGlow: string;
  badgeBg: string;
  badgeText: string;
  domains: string[];
  supportedTypes: string[];
  placeholderUrl: string;
}

export const PLATFORMS: Record<PlatformId, PlatformConfig> = {
  youtube: {
    id: "youtube",
    name: "YouTube",
    shortName: "YT",
    tagline: "Videos, Shorts, 4K UHD & 320kbps MP3",
    color: "#FF0033",
    gradient: "from-red-500/20 via-rose-500/10 to-transparent",
    borderGlow: "border-red-500/40 shadow-red-500/10",
    badgeBg: "bg-red-500/15 border-red-500/30",
    badgeText: "text-red-400",
    domains: ["youtube.com", "youtu.be", "music.youtube.com", "m.youtube.com"],
    supportedTypes: ["4K / 8K Video", "Shorts", "MP3 Audio", "1080p 60fps"],
    placeholderUrl: "https://www.youtube.com/watch?v=...",
  },
  facebook: {
    id: "facebook",
    name: "Facebook",
    shortName: "FB",
    tagline: "Reels, Watch Videos, Live Replays & Stories",
    color: "#1877F2",
    gradient: "from-blue-500/20 via-indigo-500/10 to-transparent",
    borderGlow: "border-blue-500/40 shadow-blue-500/10",
    badgeBg: "bg-blue-500/15 border-blue-500/30",
    badgeText: "text-blue-400",
    domains: ["facebook.com", "fb.watch", "fb.gg", "m.facebook.com", "web.facebook.com"],
    supportedTypes: ["FB Reels", "HD 1080p", "Watch Videos", "MP3 Audio"],
    placeholderUrl: "https://www.facebook.com/watch/?v=...",
  },
  instagram: {
    id: "instagram",
    name: "Instagram",
    shortName: "IG",
    tagline: "Reels, Video Posts, Carousels & IGTV",
    color: "#E1306C",
    gradient: "from-pink-500/20 via-purple-500/10 to-transparent",
    borderGlow: "border-pink-500/40 shadow-pink-500/10",
    badgeBg: "bg-pink-500/15 border-pink-500/30",
    badgeText: "text-pink-400",
    domains: ["instagram.com", "instagr.am", "www.instagram.com"],
    supportedTypes: ["Reels", "IGTV", "Video Posts", "Original Audio"],
    placeholderUrl: "https://www.instagram.com/reel/...",
  },
  tiktok: {
    id: "tiktok",
    name: "TikTok",
    shortName: "TT",
    tagline: "HD Videos Without Watermark & Viral Sounds",
    color: "#00F2FE",
    gradient: "from-cyan-400/20 via-pink-500/10 to-transparent",
    borderGlow: "border-cyan-400/40 shadow-cyan-400/10",
    badgeBg: "bg-cyan-500/15 border-cyan-500/30",
    badgeText: "text-cyan-300",
    domains: ["tiktok.com", "vm.tiktok.com", "vt.tiktok.com"],
    supportedTypes: ["No Watermark", "HD MP4", "Original Sound MP3"],
    placeholderUrl: "https://www.tiktok.com/@user/video/...",
  },
  twitter: {
    id: "twitter",
    name: "X (Twitter)",
    shortName: "X",
    tagline: "Tweet Videos, GIFs & Spaces Audio",
    color: "#38BDF8",
    gradient: "from-sky-400/20 via-slate-500/10 to-transparent",
    borderGlow: "border-sky-400/40 shadow-sky-400/10",
    badgeBg: "bg-sky-500/15 border-sky-500/30",
    badgeText: "text-sky-300",
    domains: ["twitter.com", "x.com", "t.co", "mobile.twitter.com"],
    supportedTypes: ["HD Videos", "GIFs to MP4", "Audio Extraction"],
    placeholderUrl: "https://x.com/user/status/...",
  },
  vimeo: {
    id: "vimeo",
    name: "Vimeo",
    shortName: "VM",
    tagline: "Cinema-Grade 4K Videos & Creator Showreels",
    color: "#1AB7EA",
    gradient: "from-sky-500/20 via-cyan-500/10 to-transparent",
    borderGlow: "border-sky-500/40 shadow-sky-500/10",
    badgeBg: "bg-sky-500/15 border-sky-500/30",
    badgeText: "text-sky-400",
    domains: ["vimeo.com", "player.vimeo.com"],
    supportedTypes: ["4K UHD", "1080p Pro", "High-Bitrate Audio"],
    placeholderUrl: "https://vimeo.com/...",
  },
  soundcloud: {
    id: "soundcloud",
    name: "SoundCloud",
    shortName: "SC",
    tagline: "Tracks, Mixes, Podcasts & DJ Sets in MP3/WAV",
    color: "#FF5500",
    gradient: "from-orange-500/20 via-amber-500/10 to-transparent",
    borderGlow: "border-orange-500/40 shadow-orange-500/10",
    badgeBg: "bg-orange-500/15 border-orange-500/30",
    badgeText: "text-orange-400",
    domains: ["soundcloud.com", "on.soundcloud.com", "m.soundcloud.com"],
    supportedTypes: ["320kbps MP3", "Original M4A", "Artwork Thumbnail"],
    placeholderUrl: "https://soundcloud.com/artist/track",
  },
  reddit: {
    id: "reddit",
    name: "Reddit",
    shortName: "RD",
    tagline: "Reddit Videos Merged with Audio Automatically",
    color: "#FF4500",
    gradient: "from-orange-600/20 via-red-500/10 to-transparent",
    borderGlow: "border-orange-500/40 shadow-orange-500/10",
    badgeBg: "bg-orange-500/15 border-orange-500/30",
    badgeText: "text-orange-400",
    domains: ["reddit.com", "redd.it", "v.redd.it"],
    supportedTypes: ["Video + Audio Muxed", "HD MP4", "GIFs"],
    placeholderUrl: "https://www.reddit.com/r/.../comments/...",
  },
  twitch: {
    id: "twitch",
    name: "Twitch",
    shortName: "TW",
    tagline: "Stream Clips, Highlights & VOD Segments",
    color: "#9146FF",
    gradient: "from-purple-500/20 via-violet-500/10 to-transparent",
    borderGlow: "border-purple-500/40 shadow-purple-500/10",
    badgeBg: "bg-purple-500/15 border-purple-500/30",
    badgeText: "text-purple-400",
    domains: ["twitch.tv", "clips.twitch.tv"],
    supportedTypes: ["1080p60 Clips", "VOD Highlights", "Audio"],
    placeholderUrl: "https://clips.twitch.tv/...",
  },
  pinterest: {
    id: "pinterest",
    name: "Pinterest",
    shortName: "PN",
    tagline: "Video Pins, Idea Pins & Story Clips",
    color: "#E60023",
    gradient: "from-rose-600/20 via-red-500/10 to-transparent",
    borderGlow: "border-rose-500/40 shadow-rose-500/10",
    badgeBg: "bg-rose-500/15 border-rose-500/30",
    badgeText: "text-rose-400",
    domains: ["pinterest.com", "pin.it"],
    supportedTypes: ["Video Pins", "Idea Pins", "HD MP4"],
    placeholderUrl: "https://www.pinterest.com/pin/...",
  },
  dailymotion: {
    id: "dailymotion",
    name: "Dailymotion",
    shortName: "DM",
    tagline: "Full HD Videos, Documentaries & Music Clips",
    color: "#00D2F3",
    gradient: "from-cyan-500/20 via-blue-500/10 to-transparent",
    borderGlow: "border-cyan-500/40 shadow-cyan-500/10",
    badgeBg: "bg-cyan-500/15 border-cyan-500/30",
    badgeText: "text-cyan-400",
    domains: ["dailymotion.com", "dai.ly"],
    supportedTypes: ["1080p HD", "MP4 Video", "MP3 Audio"],
    placeholderUrl: "https://www.dailymotion.com/video/...",
  },
  linkedin: {
    id: "linkedin",
    name: "LinkedIn",
    shortName: "IN",
    tagline: "Native Post Videos, Keynotes & Webinars",
    color: "#0A66C2",
    gradient: "from-blue-600/20 via-sky-500/10 to-transparent",
    borderGlow: "border-blue-500/40 shadow-blue-500/10",
    badgeBg: "bg-blue-500/15 border-blue-500/30",
    badgeText: "text-blue-400",
    domains: ["linkedin.com", "lnkd.in"],
    supportedTypes: ["Post Videos", "HD MP4", "Audio"],
    placeholderUrl: "https://www.linkedin.com/posts/...",
  },
  bilibili: {
    id: "bilibili",
    name: "Bilibili",
    shortName: "BL",
    tagline: "Anime, Creator Videos & High-FPS Streams",
    color: "#00A1D6",
    gradient: "from-sky-400/20 via-pink-400/10 to-transparent",
    borderGlow: "border-sky-400/40 shadow-sky-400/10",
    badgeBg: "bg-sky-500/15 border-sky-500/30",
    badgeText: "text-sky-300",
    domains: ["bilibili.com", "b23.tv"],
    supportedTypes: ["1080p HD", "MP4 Merged", "MP3 Audio"],
    placeholderUrl: "https://www.bilibili.com/video/...",
  },
  universal: {
    id: "universal",
    name: "Universal Engine",
    shortName: "WEB",
    tagline: "Supports 1,000+ Video & Audio Platforms via yt-dlp",
    color: "#8B5CF6",
    gradient: "from-violet-500/20 via-indigo-500/10 to-transparent",
    borderGlow: "border-violet-500/40 shadow-violet-500/10",
    badgeBg: "bg-violet-500/15 border-violet-500/30",
    badgeText: "text-violet-300",
    domains: [],
    supportedTypes: ["1000+ Sites", "Auto-Muxing", "4K Video & MP3"],
    placeholderUrl: "Paste any video or audio URL from YouTube, Facebook, Instagram, TikTok...",
  },
};

export const FEATURED_PLATFORM_IDS: PlatformId[] = [
  "youtube",
  "facebook",
  "instagram",
  "tiktok",
  "twitter",
  "soundcloud",
  "reddit",
  "vimeo",
  "twitch",
  "pinterest",
  "dailymotion",
  "linkedin",
];

export function detectPlatform(inputUrl: string): PlatformConfig {
  const trimmed = inputUrl.trim().toLowerCase();
  if (!trimmed) return PLATFORMS.universal;

  try {
    const withProtocol =
      trimmed.startsWith("http://") || trimmed.startsWith("https://")
        ? trimmed
        : `https://${trimmed}`;
    const parsed = new URL(withProtocol);
    const host = parsed.hostname.replace(/^www\./, "");

    for (const key of Object.keys(PLATFORMS) as PlatformId[]) {
      if (key === "universal") continue;
      const platform = PLATFORMS[key];
      if (
        platform.domains.some(
          (domain) => host === domain || host.endsWith(`.${domain}`)
        )
      ) {
        return platform;
      }
    }
  } catch {
    // Fallback string matching if URL is still being typed
    for (const key of Object.keys(PLATFORMS) as PlatformId[]) {
      if (key === "universal") continue;
      const platform = PLATFORMS[key];
      if (platform.domains.some((domain) => trimmed.includes(domain))) {
        return platform;
      }
    }
  }

  return PLATFORMS.universal;
}

export function normalizeMediaUrl(inputUrl: string): string | null {
  const trimmed = inputUrl.trim();
  if (!trimmed) return null;

  try {
    const candidate =
      trimmed.startsWith("http://") || trimmed.startsWith("https://")
        ? trimmed
        : `https://${trimmed}`;
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    if (!parsed.hostname || !parsed.hostname.includes(".")) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function formatBytes(bytes?: number | null): string {
  if (!bytes || bytes <= 0 || !Number.isFinite(bytes)) return "Auto size";
  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex++;
  }
  return `${value.toFixed(value >= 100 || unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
}

export function formatDuration(seconds?: number | null): string {
  if (!seconds || seconds <= 0 || !Number.isFinite(seconds)) return "Live / Clip";
  const total = Math.round(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;

  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export function formatCompactNumber(num?: number | null): string | null {
  if (num === undefined || num === null || !Number.isFinite(num)) return null;
  return new Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(num);
}

export function sanitizeFilename(name: string, maxLength = 90): string {
  const cleaned = name
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return (cleaned || "toolix-media").slice(0, maxLength).trim();
}
