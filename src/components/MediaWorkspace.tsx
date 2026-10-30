"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Search,
  ClipboardPaste,
  X,
  Download,
  Video,
  Music,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Clock,
  Eye,
  ThumbsUp,
  ExternalLink,
  Play,
  Volume2,
  Trash2,
  RotateCcw,
  Film,
  Headphones,
  Layers,
  ShieldCheck,
  Zap,
} from "lucide-react";
import {
  PLATFORMS,
  FEATURED_PLATFORM_IDS,
  PlatformId,
  detectPlatform,
  formatBytes,
  formatCompactNumber,
  formatDuration,
} from "@/lib/platforms";
import {
  AudioFormatOption,
  EngineStatus,
  ExtractedMediaInfo,
  HistoryItem,
  VideoFormatOption,
} from "@/lib/types";
import { PlatformIcon } from "./PlatformIcons";
import { Navbar } from "./Navbar";

const HISTORY_STORAGE_KEY = "toolix_download_history_v1";

const SAMPLE_VIDEOS = [
  {
    label: "YouTube 4K Sample",
    platform: "youtube" as PlatformId,
    url: "https://www.youtube.com/watch?v=aqz-KE-bpKQ",
  },
  {
    label: "YouTube Short",
    platform: "youtube" as PlatformId,
    url: "https://www.youtube.com/shorts/5qap5aO4i9A",
  },
  {
    label: "Vimeo HD Showcase",
    platform: "vimeo" as PlatformId,
    url: "https://vimeo.com/76979871",
  },
];

export function MediaWorkspace() {
  const [url, setUrl] = useState("");
  const [activePlatformTab, setActivePlatformTab] =
    useState<PlatformId>("universal");
  const [loading, setLoading] = useState(false);
  const [loadingStage, setLoadingStage] = useState(
    "Connecting to media source..."
  );
  const [error, setError] = useState<string | null>(null);
  const [mediaInfo, setMediaInfo] = useState<ExtractedMediaInfo | null>(null);

  // Format selection state
  const [mediaTab, setMediaTab] = useState<"video" | "audio">("video");
  const [selectedVideoId, setSelectedVideoId] = useState<string>("");
  const [selectedAudioId, setSelectedAudioId] = useState<string>("");
  const [showPreviewPlayer, setShowPreviewPlayer] = useState(false);

  // Download progress state
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadPhase, setDownloadPhase] = useState<string>("");
  const [downloadedBytes, setDownloadedBytes] = useState<number>(0);
  const [totalBytes, setTotalBytes] = useState<number | null>(null);
  const [downloadSuccess, setDownloadSuccess] = useState<string | null>(null);

  // Engine status & history
  const [engineStatus, setEngineStatus] = useState<EngineStatus | null>(null);
  const [initializingEngine, setInitializingEngine] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>([]);

  const resultRef = useRef<HTMLDivElement>(null);
  const historyRef = useRef<HTMLDivElement>(null);

  // Auto-detect platform as user types/pastes
  const detectedPlatform = url.trim()
    ? detectPlatform(url)
    : PLATFORMS[activePlatformTab];

  // Load history and check engine on mount
  useEffect(() => {
    try {
      const saved = localStorage.getItem(HISTORY_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setHistory(parsed);
        }
      }
    } catch {
      // ignore localStorage errors
    }

    fetch("/api/engine")
      .then((res) => res.json())
      .then((data: EngineStatus) => {
        setEngineStatus(data);
        if (!data.ready || !data.ffmpegInstalled) {
          handleInitEngine();
        }
      })
      .catch(() => {
        // ignore initial check error
      });
  }, []);

  const handleInitEngine = async () => {
    setInitializingEngine(true);
    try {
      const res = await fetch("/api/engine?init=true");
      const data: EngineStatus = await res.json();
      setEngineStatus(data);
    } catch {
      // ignore
    } finally {
      setInitializingEngine(false);
    }
  };

  const saveToHistory = (item: HistoryItem) => {
    setHistory((prev) => {
      const filtered = prev.filter(
        (h) => !(h.url === item.url && h.downloadedFormat === item.downloadedFormat)
      );
      const updated = [item, ...filtered].slice(0, 16);
      try {
        localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });
  };

  const clearHistory = () => {
    setHistory([]);
    try {
      localStorage.removeItem(HISTORY_STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  const handlePasteClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text && text.trim()) {
        setUrl(text.trim());
        setError(null);
        if (text.trim().startsWith("http")) {
          await handleExtract(text.trim());
        }
      }
    } catch {
      setError(
        "Clipboard permission denied. Please press Ctrl+V or Cmd+V inside the input box."
      );
    }
  };

  const handleExtract = async (overrideUrl?: string) => {
    const targetUrl = (overrideUrl ?? url).trim();
    if (!targetUrl) {
      setError(
        "Please paste a video or audio link from YouTube, Facebook, Instagram, TikTok, X, or any supported site."
      );
      return;
    }

    setLoading(true);
    setError(null);
    setDownloadSuccess(null);
    setShowPreviewPlayer(false);
    setLoadingStage("Initializing yt-dlp extraction engine...");

    const stageTimer1 = setTimeout(() => {
      setLoadingStage("Fetching video & audio streams in HD/4K...");
    }, 1400);
    const stageTimer2 = setTimeout(() => {
      setLoadingStage("Analyzing codecs, bitrates & available resolutions...");
    }, 3500);

    try {
      const response = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: targetUrl }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(
          data?.error || "Could not extract media info from this URL."
        );
      }

      const info = data as ExtractedMediaInfo;
      setMediaInfo(info);

      // Default select 1080p or highest available video format
      if (info.videoFormats.length > 0) {
        const preferredVideo =
          info.videoFormats.find((v) => v.height === 1080) ||
          info.videoFormats[0];
        setSelectedVideoId(preferredVideo.id);
      }

      // Default select 320kbps MP3 audio format
      if (info.audioFormats.length > 0) {
        setSelectedAudioId(info.audioFormats[0].id);
      }

      // Refresh engine status if it auto-installed on first extract
      if (!engineStatus?.ready) {
        fetch("/api/engine")
          .then((r) => r.json())
          .then((s) => setEngineStatus(s))
          .catch(() => {});
      }

      setTimeout(() => {
        resultRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "nearest",
        });
      }, 120);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Unable to analyze this URL. Please verify the link is public and try again.";
      setError(msg);
    } finally {
      clearTimeout(stageTimer1);
      clearTimeout(stageTimer2);
      setLoading(false);
    }
  };

  const triggerDownload = async (
    mode: "video" | "audio",
    videoOption?: VideoFormatOption,
    audioOption?: AudioFormatOption
  ) => {
    if (!mediaInfo || downloadingId) return;

    const activeOptionId =
      mode === "video"
        ? videoOption?.id || selectedVideoId
        : audioOption?.id || selectedAudioId;

    const chosenVideo =
      mode === "video"
        ? videoOption ||
          mediaInfo.videoFormats.find((v) => v.id === selectedVideoId) ||
          mediaInfo.videoFormats[0]
        : undefined;

    const chosenAudio =
      mode === "audio"
        ? audioOption ||
          mediaInfo.audioFormats.find((a) => a.id === selectedAudioId) ||
          mediaInfo.audioFormats[0]
        : undefined;

    const qualityLabel =
      mode === "video"
        ? chosenVideo?.qualityTag || "HD"
        : `${chosenAudio?.ext.toUpperCase() || "MP3"} ${
            chosenAudio?.qualityTag || "320k"
          }`;

    setDownloadingId(activeOptionId || "downloading");
    setError(null);
    setDownloadSuccess(null);
    setDownloadedBytes(0);
    setTotalBytes(null);
    setDownloadPhase(
      mode === "video"
        ? `Preparing ${chosenVideo?.label || "HD Video"} (muxing video + audio)...`
        : `Extracting ${chosenAudio?.label || "Studio Audio"} via FFmpeg...`
    );

    try {
      const response = await fetch("/api/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: mediaInfo.url,
          mode,
          formatSelector:
            mode === "video"
              ? chosenVideo?.formatSelector
              : chosenAudio?.formatSelector,
          ext: mode === "video" ? chosenVideo?.ext || "mp4" : chosenAudio?.ext || "mp3",
          audioQualityArg:
            mode === "audio" ? chosenAudio?.audioQualityArg || "0" : undefined,
          title: mediaInfo.title,
          qualityLabel,
        }),
      });

      if (!response.ok) {
        let errMessage = "Failed to download media stream.";
        try {
          const errJson = await response.json();
          if (errJson?.error) errMessage = errJson.error;
        } catch {
          // ignore
        }
        throw new Error(errMessage);
      }

      const contentLengthHeader = response.headers.get("Content-Length");
      const total = contentLengthHeader ? parseInt(contentLengthHeader, 10) : null;
      if (total && !Number.isNaN(total)) {
        setTotalBytes(total);
      }

      // Extract filename from Content-Disposition
      const disposition = response.headers.get("Content-Disposition") || "";
      let filename = `${mediaInfo.title.slice(0, 60)}.${
        mode === "video" ? chosenVideo?.ext || "mp4" : chosenAudio?.ext || "mp3"
      }`;
      const utf8Match = disposition.match(/filename\*=UTF-8''([^;]+)/i);
      const asciiMatch = disposition.match(/filename="([^"]+)"/i);
      if (utf8Match?.[1]) {
        try {
          filename = decodeURIComponent(utf8Match[1]);
        } catch {
          filename = utf8Match[1];
        }
      } else if (asciiMatch?.[1]) {
        filename = asciiMatch[1];
      }

      setDownloadPhase("Streaming media file to your device...");

      let blob: Blob;
      if (response.body) {
        const reader = response.body.getReader();
        const chunks: Uint8Array[] = [];
        let received = 0;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            chunks.push(value);
            received += value.byteLength;
            setDownloadedBytes(received);
          }
        }

        const mimeType =
          response.headers.get("Content-Type") || "application/octet-stream";
        blob = new Blob(chunks as BlobPart[], { type: mimeType });
      } else {
        blob = await response.blob();
      }

      // Trigger browser file save
      const blobUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = blobUrl;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 15000);

      setDownloadSuccess(`Saved "${filename}" (${formatBytes(blob.size)})`);

      saveToHistory({
        id: `${mediaInfo.id}-${Date.now()}`,
        url: mediaInfo.url,
        title: mediaInfo.title,
        thumbnail: mediaInfo.thumbnail,
        uploader: mediaInfo.uploader,
        duration: mediaInfo.duration,
        platformId: mediaInfo.platformId,
        downloadedFormat: qualityLabel,
        timestamp: Date.now(),
      });
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Download failed. Please try another quality or format.";
      setError(msg);
    } finally {
      setDownloadingId(null);
      setDownloadPhase("");
    }
  };

  const selectedVideoObj =
    mediaInfo?.videoFormats.find((v) => v.id === selectedVideoId) ||
    mediaInfo?.videoFormats[0];
  const selectedAudioObj =
    mediaInfo?.audioFormats.find((a) => a.id === selectedAudioId) ||
    mediaInfo?.audioFormats[0];

  const proxiedThumbnail = mediaInfo?.thumbnail
    ? `/api/proxy-image?url=${encodeURIComponent(mediaInfo.thumbnail)}`
    : null;

  return (
    <div id="top" className="min-h-screen flex flex-col">
      <Navbar
        engineStatus={engineStatus}
        initializingEngine={initializingEngine}
        onInitEngine={handleInitEngine}
        historyCount={history.length}
        onScrollToHistory={() =>
          historyRef.current?.scrollIntoView({ behavior: "smooth" })
        }
      />

      {/* Main Hero & Downloader Section */}
      <section
        id="downloader"
        className="relative mx-auto w-full max-w-6xl px-4 pt-10 pb-16 sm:px-6 lg:px-8 lg:pt-16"
      >
        {/* Hero Header */}
        <div className="mx-auto max-w-3xl text-center">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-4 py-1.5 text-xs font-medium text-violet-200 shadow-lg shadow-violet-500/10 backdrop-blur-md">
            <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
            <span>
              Universal Media Downloader • YouTube, Facebook, Instagram, TikTok &
              1,000+ Sites
            </span>
          </div>

          <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl">
            Download Video & Audio{" "}
            <span className="bg-gradient-to-r from-violet-400 via-cyan-300 to-rose-400 bg-clip-text text-transparent">
              Without Limits
            </span>
          </h1>

          <p className="mx-auto mt-4 max-w-2xl text-base text-slate-300/90 sm:text-lg">
            Paste any link from YouTube, Facebook, Instagram Reels, TikTok, X,
            SoundCloud, or Vimeo. Extract crystal-clear{" "}
            <span className="font-semibold text-white">4K / 1080p MP4</span> or{" "}
            <span className="font-semibold text-white">320kbps Studio MP3</span>{" "}
            instantly.
          </p>
        </div>

        {/* Platform Switcher Pills */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => setActivePlatformTab("universal")}
            className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all ${
              activePlatformTab === "universal" && !url.trim()
                ? "border-violet-500/50 bg-violet-500/20 text-white shadow-lg shadow-violet-500/15"
                : "border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/20 hover:bg-white/[0.06]"
            }`}
          >
            <PlatformIcon platform="universal" className="h-4 w-4 text-violet-400" />
            <span>All Platforms</span>
          </button>

          {FEATURED_PLATFORM_IDS.slice(0, 7).map((pid) => {
            const p = PLATFORMS[pid];
            const isDetected = detectedPlatform.id === pid;
            return (
              <button
                key={pid}
                type="button"
                onClick={() => setActivePlatformTab(pid)}
                className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all ${
                  isDetected
                    ? `${p.badgeBg} text-white shadow-lg`
                    : "border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/20 hover:bg-white/[0.06]"
                }`}
              >
                <span style={{ color: p.color }}>
                  <PlatformIcon platform={pid} className="h-4 w-4" />
                </span>
                <span>{p.name}</span>
              </button>
            );
          })}
        </div>

        {/* Universal Glassmorphic Input Box */}
        <div className="mx-auto mt-6 max-w-4xl">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleExtract();
            }}
            className={`group relative rounded-2xl border bg-[#0d101b]/90 p-2 shadow-2xl backdrop-blur-2xl transition-all duration-300 ${
              url.trim()
                ? detectedPlatform.borderGlow
                : "border-white/15 hover:border-violet-500/40 focus-within:border-violet-500/60"
            }`}
          >
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              {/* Auto-Detected Platform Indicator + Input */}
              <div className="relative flex flex-1 items-center">
                <div
                  className={`ml-2 flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-all ${detectedPlatform.badgeBg} ${detectedPlatform.badgeText}`}
                  title={`Detected Platform: ${detectedPlatform.name}`}
                >
                  <PlatformIcon
                    platform={detectedPlatform.id}
                    className="h-4 w-4 shrink-0"
                  />
                  <span className="hidden sm:inline">
                    {detectedPlatform.shortName}
                  </span>
                </div>

                <input
                  type="text"
                  value={url}
                  onChange={(e) => {
                    setUrl(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder={detectedPlatform.placeholderUrl}
                  aria-label="Media URL"
                  className="w-full bg-transparent px-3.5 py-3.5 text-sm text-white placeholder-slate-400 focus:outline-none sm:text-base"
                />

                {url && (
                  <button
                    type="button"
                    onClick={() => {
                      setUrl("");
                      setError(null);
                    }}
                    title="Clear URL"
                    className="mr-1 rounded-lg p-2 text-slate-400 transition hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              {/* Paste & Submit Buttons */}
              <div className="flex items-center gap-2 px-1 sm:px-0">
                <button
                  type="button"
                  onClick={handlePasteClipboard}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.05] px-3.5 py-3.5 text-xs font-semibold text-slate-200 transition hover:border-white/20 hover:bg-white/[0.1]"
                  title="Paste URL from clipboard"
                >
                  <ClipboardPaste className="h-4 w-4 text-cyan-400" />
                  <span>Paste</span>
                </button>

                <button
                  type="submit"
                  disabled={loading}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-violet-600 via-indigo-600 to-cyan-500 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-violet-600/30 transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60 sm:flex-initial"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Analyzing...</span>
                    </>
                  ) : (
                    <>
                      <Search className="h-4 w-4" />
                      <span>Fetch Media</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>

          {/* Supported Format Tags & Quick Sample Links */}
          <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 px-2 text-xs text-slate-400">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-slate-500">Capabilities:</span>
              {detectedPlatform.supportedTypes.map((tag) => (
                <span
                  key={tag}
                  className="rounded-md border border-white/[0.07] bg-white/[0.03] px-2 py-0.5 text-[11px] text-slate-300"
                >
                  {tag}
                </span>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-slate-500">Quick test:</span>
              {SAMPLE_VIDEOS.map((sample) => (
                <button
                  key={sample.label}
                  type="button"
                  onClick={() => {
                    setUrl(sample.url);
                    handleExtract(sample.url);
                  }}
                  className="rounded-md border border-violet-500/25 bg-violet-500/10 px-2.5 py-0.5 text-[11px] font-medium text-violet-300 transition hover:bg-violet-500/20 hover:text-white"
                >
                  {sample.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Loading Progress Card */}
        {loading && (
          <div className="mx-auto mt-8 max-w-3xl rounded-2xl border border-violet-500/30 bg-[#0d101b]/90 p-6 text-center shadow-2xl backdrop-blur-xl">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-500/15 text-violet-400">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
            <h3 className="text-base font-semibold text-white">
              {loadingStage}
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              Inspecting direct video & audio streams from{" "}
              <span className="font-medium text-slate-200">
                {detectedPlatform.name}
              </span>
              ...
            </p>
          </div>
        )}

        {/* Error Alert */}
        {error && (
          <div className="mx-auto mt-6 max-w-3xl rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200 shadow-lg backdrop-blur-xl">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
              <div className="flex-1">
                <p className="font-semibold text-rose-100">
                  Media Extraction Notice
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-rose-200/90">
                  {error}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setError(null)}
                className="rounded-lg p-1 text-rose-300 hover:bg-rose-500/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* Download Success Banner */}
        {downloadSuccess && (
          <div className="mx-auto mt-6 max-w-3xl rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm text-emerald-200 shadow-lg backdrop-blur-xl">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
                <div>
                  <p className="font-semibold text-emerald-100">
                    Download Complete!
                  </p>
                  <p className="text-xs text-emerald-200/90">
                    {downloadSuccess}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDownloadSuccess(null)}
                className="rounded-lg p-1 text-emerald-300 hover:bg-emerald-500/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* Extracted Media Preview & Format Selector Dashboard */}
        {mediaInfo && !loading && (
          <div
            ref={resultRef}
            className="mt-10 rounded-3xl border border-white/15 bg-[#0b0e18]/95 p-5 shadow-2xl backdrop-blur-2xl sm:p-7"
          >
            <div className="grid grid-cols-1 gap-7 lg:grid-cols-12">
              {/* Left Column: Rich Media Card (5 cols) */}
              <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-white/[0.02] p-4 sm:p-5 lg:col-span-5">
                <div>
                  {/* Thumbnail or Video Player */}
                  <div className="group relative aspect-video w-full overflow-hidden rounded-xl border border-white/10 bg-black/60 shadow-inner">
                    {showPreviewPlayer && mediaInfo.previewStreamUrl ? (
                      <video
                        src={mediaInfo.previewStreamUrl}
                        controls
                        autoPlay
                        className="h-full w-full object-contain"
                      />
                    ) : proxiedThumbnail ? (
                      <>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={proxiedThumbnail}
                          alt={mediaInfo.title}
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                          onError={(e) => {
                            if (
                              mediaInfo.thumbnail &&
                              e.currentTarget.src !== mediaInfo.thumbnail
                            ) {
                              e.currentTarget.src = mediaInfo.thumbnail;
                            }
                          }}
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                      </>
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-slate-500">
                        <Film className="h-10 w-10 text-violet-400/60" />
                        <span className="text-xs">Media Stream Ready</span>
                      </div>
                    )}

                    {/* Top Left Platform Pill */}
                    <div className="absolute top-3 left-3 flex items-center gap-1.5 rounded-lg border border-white/15 bg-black/75 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-md">
                      <span
                        style={{
                          color: PLATFORMS[mediaInfo.platformId]?.color || "#fff",
                        }}
                      >
                        <PlatformIcon
                          platform={mediaInfo.platformId}
                          className="h-3.5 w-3.5"
                        />
                      </span>
                      <span>{PLATFORMS[mediaInfo.platformId]?.name}</span>
                    </div>

                    {/* Top Right Max Resolution Pill */}
                    {mediaInfo.maxHeight && (
                      <div className="absolute top-3 right-3 rounded-lg border border-cyan-500/40 bg-cyan-500/20 px-2.5 py-1 text-[11px] font-bold text-cyan-200 backdrop-blur-md">
                        {mediaInfo.maxHeight >= 2160
                          ? "4K UHD"
                          : mediaInfo.maxHeight >= 1440
                          ? "2K QHD"
                          : mediaInfo.maxHeight >= 1080
                          ? "1080p FHD"
                          : `${mediaInfo.maxHeight}p HD`}
                      </div>
                    )}

                    {/* Bottom Right Duration Badge */}
                    <div className="absolute right-3 bottom-3 flex items-center gap-1 rounded-lg bg-black/80 px-2.5 py-1 text-xs font-semibold text-slate-100 backdrop-blur-md">
                      <Clock className="h-3 w-3 text-cyan-400" />
                      <span>{mediaInfo.durationString}</span>
                    </div>

                    {/* Play Preview Button if progressive stream is available */}
                    {!showPreviewPlayer && mediaInfo.previewStreamUrl && (
                      <button
                        type="button"
                        onClick={() => setShowPreviewPlayer(true)}
                        className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-lg border border-white/20 bg-black/75 px-3 py-1 text-xs font-semibold text-white backdrop-blur-md transition hover:bg-violet-600"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        <span>Preview Stream</span>
                      </button>
                    )}
                  </div>

                  {/* Title & Creator Metadata */}
                  <h2 className="mt-4 line-clamp-2 text-lg font-bold leading-snug text-white">
                    {mediaInfo.title}
                  </h2>

                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-300">
                    {mediaInfo.uploader && (
                      <div className="flex items-center gap-1.5 font-medium text-violet-300">
                        <span>By {mediaInfo.uploader}</span>
                        {mediaInfo.uploaderUrl && (
                          <a
                            href={mediaInfo.uploaderUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-slate-400 hover:text-white"
                          >
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    )}

                    {formatCompactNumber(mediaInfo.viewCount) && (
                      <div className="flex items-center gap-1 text-slate-400">
                        <Eye className="h-3.5 w-3.5 text-slate-500" />
                        <span>
                          {formatCompactNumber(mediaInfo.viewCount)} views
                        </span>
                      </div>
                    )}

                    {formatCompactNumber(mediaInfo.likeCount) && (
                      <div className="flex items-center gap-1 text-slate-400">
                        <ThumbsUp className="h-3.5 w-3.5 text-slate-500" />
                        <span>
                          {formatCompactNumber(mediaInfo.likeCount)} likes
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Engine & Source Info Footer */}
                <div className="mt-5 border-t border-white/10 pt-4">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span className="flex items-center gap-1.5">
                      <ShieldCheck className="h-4 w-4 text-emerald-400" />
                      <span>Auto Audio+Video Muxing Enabled</span>
                    </span>
                    <a
                      href={mediaInfo.webpageUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-1 text-violet-300 hover:underline"
                    >
                      <span>Source</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              </div>

              {/* Right Column: Video & Audio Quality Selector (7 cols) */}
              <div className="flex flex-col justify-between lg:col-span-7">
                <div>
                  {/* Mode Switcher Tabs */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                    <div className="grid w-full grid-cols-2 gap-2 rounded-2xl border border-white/10 bg-black/40 p-1.5 sm:w-auto">
                      <button
                        type="button"
                        onClick={() => setMediaTab("video")}
                        className={`flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold transition-all sm:text-sm ${
                          mediaTab === "video"
                            ? "bg-gradient-to-r from-violet-600 to-indigo-600 text-white shadow-lg shadow-violet-600/25"
                            : "text-slate-300 hover:text-white"
                        }`}
                      >
                        <Video className="h-4 w-4" />
                        <span>Video (MP4)</span>
                        <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px]">
                          {mediaInfo.videoFormats.length}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setMediaTab("audio")}
                        className={`flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold transition-all sm:text-sm ${
                          mediaTab === "audio"
                            ? "bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-lg shadow-cyan-500/25"
                            : "text-slate-300 hover:text-white"
                        }`}
                      >
                        <Music className="h-4 w-4" />
                        <span>Audio (MP3 / WAV)</span>
                        <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px]">
                          {mediaInfo.audioFormats.length}
                        </span>
                      </button>
                    </div>

                    <span className="hidden text-xs text-slate-400 sm:inline">
                      Select your preferred resolution or audio bitrate:
                    </span>
                  </div>

                  {/* Format Options Grid */}
                  {mediaTab === "video" ? (
                    <div className="mt-4 grid max-h-[340px] grid-cols-1 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2">
                      {mediaInfo.videoFormats.map((vFmt) => {
                        const isSelected = selectedVideoId === vFmt.id;
                        const isThisDownloading = downloadingId === vFmt.id;
                        return (
                          <div
                            key={vFmt.id}
                            onClick={() => setSelectedVideoId(vFmt.id)}
                            className={`group flex cursor-pointer items-center justify-between rounded-2xl border p-3.5 transition-all ${
                              isSelected
                                ? "border-violet-500/60 bg-violet-500/15 shadow-lg shadow-violet-500/10"
                                : "border-white/10 bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.05]"
                            }`}
                          >
                            <div className="min-w-0 flex-1 pr-2">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
                                    vFmt.height >= 2160
                                      ? "bg-amber-500/20 text-amber-300 border border-amber-500/30"
                                      : vFmt.height >= 1080
                                      ? "bg-violet-500/25 text-violet-200 border border-violet-500/30"
                                      : vFmt.height >= 720
                                      ? "bg-cyan-500/20 text-cyan-200 border border-cyan-500/30"
                                      : "bg-slate-700/60 text-slate-300"
                                  }`}
                                >
                                  {vFmt.qualityTag}
                                </span>
                                <span className="truncate text-sm font-bold text-white">
                                  {vFmt.label}
                                </span>
                              </div>

                              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                                <span className="uppercase text-slate-300 font-medium">
                                  {vFmt.ext}
                                </span>
                                <span>•</span>
                                <span>{vFmt.resolution}</span>
                                {vFmt.fps && vFmt.fps > 30 && (
                                  <>
                                    <span>•</span>
                                    <span className="text-cyan-300 font-medium">
                                      {vFmt.fps}fps
                                    </span>
                                  </>
                                )}
                                <span>•</span>
                                <span className="flex items-center gap-1 text-emerald-300">
                                  <Volume2 className="h-3 w-3" />
                                  <span>Audio</span>
                                </span>
                                <span>•</span>
                                <span className="font-medium text-slate-200">
                                  {formatBytes(vFmt.filesize)}
                                </span>
                              </div>
                            </div>

                            <button
                              type="button"
                              disabled={Boolean(downloadingId)}
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedVideoId(vFmt.id);
                                triggerDownload("video", vFmt, undefined);
                              }}
                              title={`Download ${vFmt.label}`}
                              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-all ${
                                isSelected
                                  ? "border-violet-400/50 bg-violet-600 text-white hover:bg-violet-500"
                                  : "border-white/10 bg-white/[0.05] text-slate-200 hover:border-violet-500/40 hover:bg-violet-600 hover:text-white"
                              } disabled:opacity-50`}
                            >
                              {isThisDownloading ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Download className="h-4 w-4" />
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="mt-4 grid max-h-[340px] grid-cols-1 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2">
                      {mediaInfo.audioFormats.map((aFmt) => {
                        const isSelected = selectedAudioId === aFmt.id;
                        const isThisDownloading = downloadingId === aFmt.id;
                        return (
                          <div
                            key={aFmt.id}
                            onClick={() => setSelectedAudioId(aFmt.id)}
                            className={`group flex cursor-pointer items-center justify-between rounded-2xl border p-3.5 transition-all ${
                              isSelected
                                ? "border-cyan-500/60 bg-cyan-500/15 shadow-lg shadow-cyan-500/10"
                                : "border-white/10 bg-white/[0.02] hover:border-white/20 hover:bg-white/[0.05]"
                            }`}
                          >
                            <div className="min-w-0 flex-1 pr-2">
                              <div className="flex items-center gap-2">
                                <span className="rounded-md border border-cyan-500/30 bg-cyan-500/20 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-cyan-200">
                                  {aFmt.ext.toUpperCase()}
                                </span>
                                <span className="truncate text-sm font-bold text-white">
                                  {aFmt.label}
                                </span>
                              </div>

                              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                                <span className="text-cyan-300 font-medium">
                                  {aFmt.qualityTag}
                                </span>
                                <span>•</span>
                                <span>{aFmt.acodec}</span>
                                <span>•</span>
                                <span className="font-medium text-slate-200">
                                  {formatBytes(aFmt.filesize)}
                                </span>
                              </div>
                            </div>

                            <button
                              type="button"
                              disabled={Boolean(downloadingId)}
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedAudioId(aFmt.id);
                                triggerDownload("audio", undefined, aFmt);
                              }}
                              title={`Download ${aFmt.label}`}
                              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-all ${
                                isSelected
                                  ? "border-cyan-400/50 bg-cyan-600 text-white hover:bg-cyan-500"
                                  : "border-white/10 bg-white/[0.05] text-slate-200 hover:border-cyan-500/40 hover:bg-cyan-600 hover:text-white"
                              } disabled:opacity-50`}
                            >
                              {isThisDownloading ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Headphones className="h-4 w-4" />
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Live Download Progress & Primary Download Button */}
                <div className="mt-6 border-t border-white/10 pt-4">
                  {downloadingId && (
                    <div className="mb-4 rounded-xl border border-violet-500/30 bg-violet-500/10 p-3.5">
                      <div className="flex items-center justify-between text-xs font-medium text-violet-200">
                        <span className="flex items-center gap-2">
                          <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
                          <span>{downloadPhase}</span>
                        </span>
                        {downloadedBytes > 0 && (
                          <span className="font-mono text-cyan-300">
                            {formatBytes(downloadedBytes)}
                            {totalBytes ? ` / ${formatBytes(totalBytes)}` : ""}
                          </span>
                        )}
                      </div>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-violet-500 via-cyan-400 to-emerald-400 transition-all duration-300"
                          style={{
                            width:
                              totalBytes && downloadedBytes > 0
                                ? `${Math.min(
                                    100,
                                    Math.round((downloadedBytes / totalBytes) * 100)
                                  )}%`
                                : "65%",
                          }}
                        />
                      </div>
                    </div>
                  )}

                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="text-xs text-slate-400">
                      {mediaTab === "video" && selectedVideoObj ? (
                        <span>
                          Selected:{" "}
                          <strong className="text-white">
                            {selectedVideoObj.label}
                          </strong>{" "}
                          ({selectedVideoObj.resolution} •{" "}
                          {formatBytes(selectedVideoObj.filesize)})
                        </span>
                      ) : mediaTab === "audio" && selectedAudioObj ? (
                        <span>
                          Selected:{" "}
                          <strong className="text-white">
                            {selectedAudioObj.label}
                          </strong>{" "}
                          ({formatBytes(selectedAudioObj.filesize)})
                        </span>
                      ) : null}
                    </div>

                    <button
                      type="button"
                      disabled={Boolean(downloadingId)}
                      onClick={() =>
                        triggerDownload(
                          mediaTab,
                          selectedVideoObj,
                          selectedAudioObj
                        )
                      }
                      className={`flex items-center justify-center gap-2.5 rounded-2xl px-7 py-3.5 text-sm font-bold text-white shadow-xl transition-all hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60 ${
                        mediaTab === "video"
                          ? "bg-gradient-to-r from-violet-600 via-indigo-600 to-cyan-500 shadow-violet-600/25"
                          : "bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600 shadow-cyan-500/25"
                      }`}
                    >
                      {downloadingId ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>Processing Download...</span>
                        </>
                      ) : (
                        <>
                          <Download className="h-4 w-4" />
                          <span>
                            Download{" "}
                            {mediaTab === "video"
                              ? selectedVideoObj?.qualityTag || "Video"
                              : `${
                                  selectedAudioObj?.ext.toUpperCase() || "MP3"
                                } (${selectedAudioObj?.qualityTag || "320k"})`}
                          </span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Quick Value Highlights Bar */}
        <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            {
              icon: Layers,
              title: "4K & 1080p Auto-Mux",
              desc: "Merges highest video & audio streams automatically via FFmpeg",
              color: "text-violet-400",
            },
            {
              icon: Headphones,
              title: "320kbps Studio MP3",
              desc: "Convert any video or reel to MP3, M4A, WAV, or Opus audio",
              color: "text-cyan-400",
            },
            {
              icon: Zap,
              title: "1,000+ Platforms",
              desc: "YouTube, Facebook, Instagram, TikTok, X, SoundCloud & more",
              color: "text-amber-400",
            },
            {
              icon: ShieldCheck,
              title: "No Watermarks or Ads",
              desc: "Direct clean streams with zero tracking or quality loss",
              color: "text-emerald-400",
            },
          ].map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4 backdrop-blur-lg"
            >
              <item.icon className={`h-5 w-5 ${item.color}`} />
              <h3 className="mt-2.5 text-sm font-bold text-white">
                {item.title}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                {item.desc}
              </p>
            </div>
          ))}
        </div>

        {/* Recent Downloads History Section */}
        <div ref={historyRef} className="mt-14 scroll-mt-24">
          {history.length > 0 && (
            <div className="rounded-3xl border border-white/10 bg-white/[0.02] p-6 backdrop-blur-xl">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
                <div>
                  <h2 className="text-lg font-bold text-white">
                    Recent Downloads
                  </h2>
                  <p className="text-xs text-slate-400">
                    Saved locally in your browser for quick re-downloading
                  </p>
                </div>

                <button
                  type="button"
                  onClick={clearHistory}
                  className="flex items-center gap-1.5 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Clear History</span>
                </button>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {history.map((item) => {
                  const p = PLATFORMS[item.platformId] || PLATFORMS.universal;
                  const thumbUrl = item.thumbnail
                    ? `/api/proxy-image?url=${encodeURIComponent(item.thumbnail)}`
                    : null;
                  return (
                    <div
                      key={item.id}
                      className="group flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0b0e18]/80 p-3 transition hover:border-violet-500/40"
                    >
                      <div>
                        <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-black/50">
                          {thumbUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={thumbUrl}
                              alt={item.title}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-slate-600">
                              <Film className="h-6 w-6" />
                            </div>
                          )}
                          <span className="absolute top-2 left-2 flex items-center gap-1 rounded-md bg-black/80 px-2 py-0.5 text-[10px] font-semibold text-white">
                            <span style={{ color: p.color }}>
                              <PlatformIcon
                                platform={item.platformId}
                                className="h-3 w-3"
                              />
                            </span>
                            {p.shortName}
                          </span>
                          <span className="absolute right-2 bottom-2 rounded-md bg-violet-600/90 px-2 py-0.5 text-[10px] font-bold text-white">
                            {item.downloadedFormat}
                          </span>
                        </div>

                        <h4 className="mt-2.5 line-clamp-2 text-xs font-semibold text-slate-100">
                          {item.title}
                        </h4>
                      </div>

                      <div className="mt-3 flex items-center justify-between border-t border-white/[0.06] pt-2.5 text-[11px] text-slate-400">
                        <span>{formatDuration(item.duration)}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setUrl(item.url);
                            handleExtract(item.url);
                            window.scrollTo({ top: 0, behavior: "smooth" });
                          }}
                          className="flex items-center gap-1 font-semibold text-violet-300 hover:text-white"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>Load Again</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
