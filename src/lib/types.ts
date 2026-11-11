import { PlatformId } from "./platforms";

export interface VideoFormatOption {
  id: string;
  label: string;
  qualityTag: string; // e.g. "4K UHD", "2K QHD", "FHD", "HD", "SD"
  resolution: string; // e.g. "3840x2160", "1920x1080"
  height: number;
  fps: number | null;
  ext: "mp4" | "webm";
  vcodec: string;
  acodec: string;
  hasAudio: boolean; // true if native progressive or auto-merged with ffmpeg
  needsMerge: boolean; // true if video-only stream that yt-dlp merges with bestaudio
  filesize: number | null;
  tbr: number | null;
  formatSelector: string; // yt-dlp -f selector
  directUrl?: string;
}

export interface AudioFormatOption {
  id: string;
  label: string;
  qualityTag: string; // e.g. "Studio 320k", "High 192k", "Original", "Lossless"
  ext: "mp3" | "m4a" | "wav" | "opus";
  bitrate: number | null; // kbps
  acodec: string;
  filesize: number | null;
  isConverted: boolean; // true when extracted/transcoded via ffmpeg
  audioQualityArg: string; // e.g. "0" (best/320K), "192K", "128K"
  formatSelector: string;
  directUrl?: string;
}

export interface ExtractedMediaInfo {
  id: string;
  url: string;
  webpageUrl: string;
  title: string;
  description: string | null;
  thumbnail: string | null;
  duration: number | null;
  durationString: string;
  uploader: string | null;
  uploaderUrl: string | null;
  viewCount: number | null;
  likeCount: number | null;
  uploadDate: string | null;
  platformId: PlatformId;
  extractor: string;
  maxHeight: number | null;
  previewStreamUrl: string | null;
  videoFormats: VideoFormatOption[];
  audioFormats: AudioFormatOption[];
}

export interface HistoryItem {
  id: string;
  url: string;
  title: string;
  thumbnail: string | null;
  uploader: string | null;
  duration: number | null;
  platformId: PlatformId;
  downloadedFormat: string;
  timestamp: number;
}

export interface EngineStatus {
  ready: boolean;
  ytDlpInstalled: boolean;
  ytDlpVersion: string | null;
  ytDlpPath: string | null;
  ffmpegInstalled: boolean;
  ffmpegPath: string | null;
  cookiesConfigured?: boolean;
  authSource?: "admin-db" | "file" | "env" | "browser" | null;
}
