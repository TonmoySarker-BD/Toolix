"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Search,
  ClipboardPaste,
  X,
  Download,
  Video,
  Music,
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
  ShieldCheck,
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
  ExtractedMediaInfo,
  HistoryItem,
  VideoFormatOption,
} from "@/lib/types";
import { PlatformIcon } from "./PlatformIcons";
import {
  getClientTelemetryHeaders,
  notifyAdminCrmLive,
} from "./AnalyticsTracker";

const HISTORY_STORAGE_KEY = "toolix_download_history_v1";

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

  // History
  const [history, setHistory] = useState<HistoryItem[]>([]);

  const resultRef = useRef<HTMLDivElement>(null);
  const engineWarmedUpRef = useRef(false);

  // Auto-detect platform as user types/pastes
  const detectedPlatform = url.trim()
    ? detectPlatform(url)
    : PLATFORMS[activePlatformTab];

  // Load local history only (no network calls during initial page load)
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
  }, []);

  const warmUpEngineOnInteraction = () => {
    if (engineWarmedUpRef.current) return;
    engineWarmedUpRef.current = true;
    fetch("/api/engine?init=true").catch(() => {});
  };

  const saveToHistory = (item: HistoryItem) => {
    setHistory((prev) => {
      const filtered = prev.filter(
        (h) =>
          !(h.url === item.url && h.downloadedFormat === item.downloadedFormat)
      );
      const updated = [item, ...filtered].slice(0, 12);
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
    warmUpEngineOnInteraction();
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
      const clientHeaders = await getClientTelemetryHeaders();
      const response = await fetch("/api/extract", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...clientHeaders,
        },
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

      if (info.videoFormats.length > 0) {
        const preferredVideo =
          info.videoFormats.find((v) => v.height === 1080) ||
          info.videoFormats[0];
        setSelectedVideoId(preferredVideo.id);
      }

      if (info.audioFormats.length > 0) {
        setSelectedAudioId(info.audioFormats[0].id);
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
      notifyAdminCrmLive();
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
      const clientHeaders = await getClientTelemetryHeaders();
      const response = await fetch("/api/download", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...clientHeaders,
        },
        body: JSON.stringify({
          url: mediaInfo.url,
          mode,
          formatSelector:
            mode === "video"
              ? chosenVideo?.formatSelector
              : chosenAudio?.formatSelector,
          ext:
            mode === "video"
              ? chosenVideo?.ext || "mp4"
              : chosenAudio?.ext || "mp3",
          audioQualityArg:
            mode === "audio" ? chosenAudio?.audioQualityArg || "0" : undefined,
          title: mediaInfo.title,
          uploader: mediaInfo.uploader,
          thumbnail: mediaInfo.thumbnail,
          mediaDuration: mediaInfo.duration,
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
      const total = contentLengthHeader
        ? parseInt(contentLengthHeader, 10)
        : null;
      if (total && !Number.isNaN(total)) {
        setTotalBytes(total);
      }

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
      notifyAdminCrmLive();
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
    <section
      id="downloader"
      aria-labelledby="hero-heading"
      className="relative mx-auto w-full max-w-5xl px-4 pt-12 pb-12 sm:px-6 lg:px-8 lg:pt-16 min-h-svh"
    >
      {/* Hero Headline */}
      <div className="mx-auto max-w-3xl text-center">
        <h1
          id="hero-heading"
          className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl"
        >
          Download Video & Audio{" "}
          <span className="bg-gradient-to-r from-violet-300 via-cyan-300 to-rose-300 bg-clip-text text-transparent">
            Without Limits
          </span>
        </h1>

        <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-slate-200 sm:text-lg">
          Paste any link from YouTube, Facebook, Instagram Reels, TikTok, X,
          SoundCloud, or Vimeo. Extract crystal-clear{" "}
          <strong className="font-semibold text-white">4K / 1080p MP4</strong>{" "}
          or{" "}
          <strong className="font-semibold text-white">
            320kbps Studio MP3
          </strong>{" "}
          instantly.
        </p>
      </div>

      {/* Platform Switcher Pills */}
      <div
        role="group"
        aria-label="Filter by media platform"
        className="mt-8 flex flex-wrap items-center justify-center gap-2"
      >
        <button
          type="button"
          aria-pressed={activePlatformTab === "universal" && !url.trim()}
          onClick={() => setActivePlatformTab("universal")}
          className={`flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${
            activePlatformTab === "universal" && !url.trim()
              ? "border-violet-400/60 bg-violet-950/90 text-white shadow-md"
              : "border-white/15 bg-[#0b0e18] text-slate-200 hover:border-white/30 hover:text-white"
          }`}
        >
          <span aria-hidden="true">
            <PlatformIcon
              platform="universal"
              className="h-4 w-4 text-violet-300"
            />
          </span>
          <span>All Platforms</span>
        </button>

        {FEATURED_PLATFORM_IDS.slice(0, 7).map((pid) => {
          const p = PLATFORMS[pid];
          const isDetected = detectedPlatform.id === pid;
          return (
            <button
              key={pid}
              type="button"
              aria-pressed={isDetected}
              onClick={() => setActivePlatformTab(pid)}
              className={`flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${
                isDetected
                  ? `${p.badgeBg} text-white shadow-md`
                  : "border-white/15 bg-[#0b0e18] text-slate-200 hover:border-white/30 hover:text-white"
              }`}
            >
              <span style={{ color: p.color }} aria-hidden="true">
                <PlatformIcon platform={pid} className="h-4 w-4" />
              </span>
              <span>{p.name}</span>
            </button>
          );
        })}
      </div>

      {/* Universal Input Box */}
      <div className="relative mx-auto mt-7 max-w-3xl">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleExtract();
          }}
          className={`group relative rounded-2xl border bg-[#0b0e18] p-2.5 shadow-2xl transition-colors duration-200 ${
            url.trim()
              ? detectedPlatform.borderGlow
              : "border-white/20 hover:border-violet-400/50 focus-within:border-violet-400/70"
          }`}
        >
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            {/* Auto-Detected Platform Indicator + Input */}
            <div className="relative flex flex-1 items-center">
              <div
                className={`ml-1.5 flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-bold ${detectedPlatform.badgeBg} ${detectedPlatform.badgeText}`}
                title={`Detected Platform: ${detectedPlatform.name}`}
              >
                <span aria-hidden="true">
                  <PlatformIcon
                    platform={detectedPlatform.id}
                    className="h-4 w-4 shrink-0"
                  />
                </span>
                <span className="hidden sm:inline">
                  {detectedPlatform.shortName}
                </span>
              </div>

              <label htmlFor="media-url-input" className="sr-only">
                Video or Audio URL
              </label>
              <input
                id="media-url-input"
                type="url"
                value={url}
                onFocus={warmUpEngineOnInteraction}
                onChange={(e) => {
                  setUrl(e.target.value);
                  if (error) setError(null);
                }}
                placeholder={detectedPlatform.placeholderUrl}
                className="w-full bg-transparent px-3.5 py-3.5 text-sm text-white placeholder-slate-300 focus:outline-none sm:text-base"
              />

              {url && (
                <button
                  type="button"
                  onClick={() => {
                    setUrl("");
                    setError(null);
                  }}
                  aria-label="Clear URL input"
                  title="Clear URL"
                  className="mr-1 rounded-lg p-2 text-slate-300 transition hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Paste & Submit Buttons */}
            <div className="flex items-center gap-2 px-1 sm:px-0">
              <button
                type="button"
                onClick={handlePasteClipboard}
                aria-label="Paste URL from clipboard"
                className="flex items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/[0.06] px-4 py-3.5 text-xs font-bold text-white transition hover:border-white/35 hover:bg-white/[0.12] focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
              >
                <ClipboardPaste
                  className="h-4 w-4 text-cyan-300"
                  aria-hidden="true"
                />
                <span>Paste</span>
              </button>

              <button
                type="submit"
                disabled={loading}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-violet-400/30 bg-violet-700 bg-gradient-to-r from-violet-700 via-indigo-700 to-blue-700 px-6 py-3.5 text-sm font-bold text-white shadow-lg transition hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 disabled:cursor-not-allowed disabled:opacity-60 sm:flex-initial"
              >
                {loading ? (
                  <>
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                    <span>Analyzing...</span>
                  </>
                ) : (
                  <>
                    <Search className="h-4 w-4" aria-hidden="true" />
                    <span>Fetch Media</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Loading Progress Card */}
      {loading && (
        <div
          role="status"
          aria-live="polite"
          className="mx-auto mt-8 max-w-3xl rounded-2xl border border-violet-500/40 bg-[#0d101b] p-6 text-center shadow-2xl"
        >
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-950 text-violet-300">
            <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
          </div>
          <h2 className="text-base font-semibold text-white">{loadingStage}</h2>
          <p className="mt-1 text-xs text-slate-300">
            Inspecting direct video & audio streams from{" "}
            <span className="font-semibold text-white">
              {detectedPlatform.name}
            </span>
            ...
          </p>
        </div>
      )}

      {/* Error Alert */}
      {error && (
        <div
          role="alert"
          className="mx-auto mt-6 max-w-3xl rounded-2xl border border-rose-500/50 bg-rose-950/80 p-4 text-sm text-rose-100 shadow-lg"
        >
          <div className="flex items-start gap-3">
            <AlertCircle
              className="mt-0.5 h-5 w-5 shrink-0 text-rose-300"
              aria-hidden="true"
            />
            <div className="flex-1">
              <p className="font-bold text-white">Media Extraction Notice</p>
              <p className="mt-0.5 text-xs leading-relaxed text-rose-100">
                {error}
              </p>
            </div>
            <button
              type="button"
              aria-label="Dismiss error notice"
              onClick={() => setError(null)}
              className="rounded-lg p-1 text-rose-200 hover:bg-rose-500/20"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Download Success Banner */}
      {downloadSuccess && (
        <div
          role="status"
          className="mx-auto mt-6 max-w-3xl rounded-2xl border border-emerald-500/50 bg-emerald-950/80 p-4 text-sm text-emerald-100 shadow-lg"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <CheckCircle2
                className="h-5 w-5 shrink-0 text-emerald-300"
                aria-hidden="true"
              />
              <div>
                <p className="font-bold text-white">Download Complete!</p>
                <p className="text-xs text-emerald-100">{downloadSuccess}</p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Dismiss download notification"
              onClick={() => setDownloadSuccess(null)}
              className="rounded-lg p-1 text-emerald-200 hover:bg-emerald-500/20"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Extracted Media Preview & Format Selector Dashboard */}
      {mediaInfo && !loading && (
        <div
          ref={resultRef}
          className="mt-10 rounded-3xl border border-white/15 bg-[#0b0e18] p-5 shadow-2xl sm:p-7"
        >
          <div className="grid grid-cols-1 gap-7 lg:grid-cols-12">
            {/* Left Column: Rich Media Card (5 cols) */}
            <div className="flex flex-col justify-between rounded-2xl border border-white/15 bg-[#060811] p-4 sm:p-5 lg:col-span-5">
              <div>
                {/* Thumbnail or Video Player */}
                <div className="group relative aspect-video w-full overflow-hidden rounded-xl border border-white/15 bg-black shadow-inner">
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
                        width={640}
                        height={360}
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
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent"
                      />
                    </>
                  ) : (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-slate-300">
                      <Film
                        className="h-10 w-10 text-violet-300"
                        aria-hidden="true"
                      />
                      <span className="text-xs">Media Stream Ready</span>
                    </div>
                  )}

                  {/* Top Left Platform Pill */}
                  <div className="absolute top-3 left-3 flex items-center gap-1.5 rounded-lg border border-white/20 bg-black/85 px-2.5 py-1 text-xs font-semibold text-white">
                    <span
                      style={{
                        color:
                          PLATFORMS[mediaInfo.platformId]?.color || "#ffffff",
                      }}
                      aria-hidden="true"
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
                    <div className="absolute top-3 right-3 rounded-lg border border-cyan-400/50 bg-cyan-950/90 px-2.5 py-1 text-[11px] font-bold text-cyan-200">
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
                  <div className="absolute right-3 bottom-3 flex items-center gap-1 rounded-lg bg-black/85 px-2.5 py-1 text-xs font-semibold text-white">
                    <Clock
                      className="h-3 w-3 text-cyan-300"
                      aria-hidden="true"
                    />
                    <span>{mediaInfo.durationString}</span>
                  </div>

                  {/* Play Preview Button if progressive stream is available */}
                  {!showPreviewPlayer && mediaInfo.previewStreamUrl && (
                    <button
                      type="button"
                      onClick={() => setShowPreviewPlayer(true)}
                      className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-lg border border-white/25 bg-black/85 px-3 py-1 text-xs font-semibold text-white transition hover:bg-violet-700"
                    >
                      <Play
                        className="h-3.5 w-3.5 fill-current"
                        aria-hidden="true"
                      />
                      <span>Preview Stream</span>
                    </button>
                  )}
                </div>

                {/* Title & Creator Metadata */}
                <h2 className="mt-4 line-clamp-2 text-lg font-bold leading-snug text-white">
                  {mediaInfo.title}
                </h2>

                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-200">
                  {mediaInfo.uploader && (
                    <div className="flex items-center gap-1.5 font-semibold text-violet-200">
                      <span>By {mediaInfo.uploader}</span>
                      {mediaInfo.uploaderUrl && (
                        <a
                          href={mediaInfo.uploaderUrl}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`Visit ${mediaInfo.uploader} channel`}
                          className="text-slate-300 hover:text-white"
                        >
                          <ExternalLink
                            className="h-3 w-3"
                            aria-hidden="true"
                          />
                        </a>
                      )}
                    </div>
                  )}

                  {formatCompactNumber(mediaInfo.viewCount) && (
                    <div className="flex items-center gap-1 text-slate-300">
                      <Eye
                        className="h-3.5 w-3.5 text-slate-300"
                        aria-hidden="true"
                      />
                      <span>
                        {formatCompactNumber(mediaInfo.viewCount)} views
                      </span>
                    </div>
                  )}

                  {formatCompactNumber(mediaInfo.likeCount) && (
                    <div className="flex items-center gap-1 text-slate-300">
                      <ThumbsUp
                        className="h-3.5 w-3.5 text-slate-300"
                        aria-hidden="true"
                      />
                      <span>
                        {formatCompactNumber(mediaInfo.likeCount)} likes
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Engine & Source Info Footer */}
              <div className="mt-5 border-t border-white/15 pt-4">
                <div className="flex items-center justify-between text-xs text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <ShieldCheck
                      className="h-4 w-4 text-emerald-400"
                      aria-hidden="true"
                    />
                    <span>Auto Audio+Video Muxing Enabled</span>
                  </span>
                  <a
                    href={mediaInfo.webpageUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 font-semibold text-violet-200 hover:underline"
                  >
                    <span>Source</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </div>

            {/* Right Column: Video & Audio Quality Selector (7 cols) */}
            <div className="flex flex-col justify-between lg:col-span-7">
              <div>
                {/* Mode Switcher Tabs */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-4">
                  <div
                    role="tablist"
                    aria-label="Media format type"
                    className="grid w-full grid-cols-2 gap-2 rounded-2xl border border-white/15 bg-black/60 p-1.5 sm:w-auto"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={mediaTab === "video"}
                      onClick={() => setMediaTab("video")}
                      className={`flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold transition-colors sm:text-sm ${
                        mediaTab === "video"
                          ? "bg-violet-700 text-white shadow-md"
                          : "text-slate-200 hover:text-white"
                      }`}
                    >
                      <Video className="h-4 w-4" aria-hidden="true" />
                      <span>Video (MP4)</span>
                      <span className="rounded-full bg-black/40 px-2 py-0.5 text-[10px] text-white">
                        {mediaInfo.videoFormats.length}
                      </span>
                    </button>

                    <button
                      type="button"
                      role="tab"
                      aria-selected={mediaTab === "audio"}
                      onClick={() => setMediaTab("audio")}
                      className={`flex items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-xs font-bold transition-colors sm:text-sm ${
                        mediaTab === "audio"
                          ? "bg-sky-700 text-white shadow-md"
                          : "text-slate-200 hover:text-white"
                      }`}
                    >
                      <Music className="h-4 w-4" aria-hidden="true" />
                      <span>Audio (MP3 / WAV)</span>
                      <span className="rounded-full bg-black/40 px-2 py-0.5 text-[10px] text-white">
                        {mediaInfo.audioFormats.length}
                      </span>
                    </button>
                  </div>

                  <span className="hidden text-xs text-slate-300 sm:inline">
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
                          className={`group flex cursor-pointer items-center justify-between rounded-2xl border p-3.5 transition-colors ${
                            isSelected
                              ? "border-violet-400/70 bg-violet-950/60 shadow-md"
                              : "border-white/15 bg-[#060811] hover:border-white/30"
                          }`}
                        >
                          <div className="min-w-0 flex-1 pr-2">
                            <div className="flex items-center gap-2">
                              <span
                                className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
                                  vFmt.height >= 2160
                                    ? "border border-amber-400/40 bg-amber-950 text-amber-200"
                                    : vFmt.height >= 1080
                                    ? "border border-violet-400/40 bg-violet-950 text-violet-200"
                                    : vFmt.height >= 720
                                    ? "border border-cyan-400/40 bg-cyan-950 text-cyan-200"
                                    : "bg-slate-800 text-slate-200"
                                }`}
                              >
                                {vFmt.qualityTag}
                              </span>
                              <span className="truncate text-sm font-bold text-white">
                                {vFmt.label}
                              </span>
                            </div>

                            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-300">
                              <span className="font-semibold uppercase text-white">
                                {vFmt.ext}
                              </span>
                              <span aria-hidden="true">•</span>
                              <span>{vFmt.resolution}</span>
                              {vFmt.fps && vFmt.fps > 30 && (
                                <>
                                  <span aria-hidden="true">•</span>
                                  <span className="font-semibold text-cyan-200">
                                    {vFmt.fps}fps
                                  </span>
                                </>
                              )}
                              <span aria-hidden="true">•</span>
                              <span className="flex items-center gap-1 text-emerald-300">
                                <Volume2
                                  className="h-3 w-3"
                                  aria-hidden="true"
                                />
                                <span>Audio</span>
                              </span>
                              <span aria-hidden="true">•</span>
                              <span className="font-semibold text-white">
                                {formatBytes(vFmt.filesize)}
                              </span>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={Boolean(downloadingId)}
                            aria-label={`Download ${vFmt.label}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedVideoId(vFmt.id);
                              triggerDownload("video", vFmt, undefined);
                            }}
                            title={`Download ${vFmt.label}`}
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                              isSelected
                                ? "border-violet-400/50 bg-violet-700 text-white hover:bg-violet-600"
                                : "border-white/20 bg-white/[0.06] text-white hover:border-violet-400/50 hover:bg-violet-700"
                            } disabled:opacity-50`}
                          >
                            {isThisDownloading ? (
                              <Loader2
                                className="h-4 w-4 animate-spin"
                                aria-hidden="true"
                              />
                            ) : (
                              <Download
                                className="h-4 w-4"
                                aria-hidden="true"
                              />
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
                          className={`group flex cursor-pointer items-center justify-between rounded-2xl border p-3.5 transition-colors ${
                            isSelected
                              ? "border-cyan-400/70 bg-cyan-950/60 shadow-md"
                              : "border-white/15 bg-[#060811] hover:border-white/30"
                          }`}
                        >
                          <div className="min-w-0 flex-1 pr-2">
                            <div className="flex items-center gap-2">
                              <span className="rounded-md border border-cyan-400/40 bg-cyan-950 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-cyan-200">
                                {aFmt.ext.toUpperCase()}
                              </span>
                              <span className="truncate text-sm font-bold text-white">
                                {aFmt.label}
                              </span>
                            </div>

                            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-300">
                              <span className="font-semibold text-cyan-200">
                                {aFmt.qualityTag}
                              </span>
                              <span aria-hidden="true">•</span>
                              <span>{aFmt.acodec}</span>
                              <span aria-hidden="true">•</span>
                              <span className="font-semibold text-white">
                                {formatBytes(aFmt.filesize)}
                              </span>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={Boolean(downloadingId)}
                            aria-label={`Download ${aFmt.label}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedAudioId(aFmt.id);
                              triggerDownload("audio", undefined, aFmt);
                            }}
                            title={`Download ${aFmt.label}`}
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                              isSelected
                                ? "border-cyan-400/50 bg-sky-700 text-white hover:bg-sky-600"
                                : "border-white/20 bg-white/[0.06] text-white hover:border-cyan-400/50 hover:bg-sky-700"
                            } disabled:opacity-50`}
                          >
                            {isThisDownloading ? (
                              <Loader2
                                className="h-4 w-4 animate-spin"
                                aria-hidden="true"
                              />
                            ) : (
                              <Headphones
                                className="h-4 w-4"
                                aria-hidden="true"
                              />
                            )}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Live Download Progress & Primary Download Button */}
              <div className="mt-6 border-t border-white/15 pt-4">
                {downloadingId && (
                  <div
                    role="status"
                    aria-live="polite"
                    className="mb-4 rounded-xl border border-violet-400/40 bg-violet-950/70 p-3.5"
                  >
                    <div className="flex items-center justify-between text-xs font-semibold text-violet-100">
                      <span className="flex items-center gap-2">
                        <Loader2
                          className="h-4 w-4 animate-spin text-cyan-300"
                          aria-hidden="true"
                        />
                        <span>{downloadPhase}</span>
                      </span>
                      {downloadedBytes > 0 && (
                        <span className="font-mono text-cyan-200">
                          {formatBytes(downloadedBytes)}
                          {totalBytes ? ` / ${formatBytes(totalBytes)}` : ""}
                        </span>
                      )}
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-violet-400 via-cyan-300 to-emerald-300 transition-all duration-300"
                        style={{
                          width:
                            totalBytes && downloadedBytes > 0
                              ? `${Math.min(
                                  100,
                                  Math.round(
                                    (downloadedBytes / totalBytes) * 100
                                  )
                                )}%`
                              : "65%",
                        }}
                      />
                    </div>
                  </div>
                )}

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="text-xs text-slate-300">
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
                    className={`flex items-center justify-center gap-2.5 rounded-2xl border border-violet-400/30 px-7 py-3.5 text-sm font-bold text-white shadow-xl transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60 ${
                      mediaTab === "video"
                        ? "bg-violet-700 bg-gradient-to-r from-violet-700 via-indigo-700 to-blue-700"
                        : "bg-sky-700 bg-gradient-to-r from-sky-700 via-blue-700 to-indigo-700"
                    }`}
                  >
                    {downloadingId ? (
                      <>
                        <Loader2
                          className="h-4 w-4 animate-spin"
                          aria-hidden="true"
                        />
                        <span>Processing Download...</span>
                      </>
                    ) : (
                      <>
                        <Download className="h-4 w-4" aria-hidden="true" />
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

      {/* Recent Downloads History Section */}
      {history.length > 0 && (
        <div className="mt-12 rounded-3xl border border-white/15 bg-[#0b0e18] p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/15 pb-4">
            <div>
              <h2 className="text-lg font-bold text-white">Recent Downloads</h2>
              <p className="text-xs text-slate-300">
                Saved locally in your browser for quick re-downloading
              </p>
            </div>

            <button
              type="button"
              onClick={clearHistory}
              className="flex items-center gap-1.5 rounded-xl border border-rose-400/40 bg-rose-950/80 px-3 py-1.5 text-xs font-semibold text-rose-200 transition hover:bg-rose-900"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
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
                <article
                  key={item.id}
                  className="group flex flex-col justify-between rounded-2xl border border-white/15 bg-[#060811] p-3 transition hover:border-violet-400/50"
                >
                  <div>
                    <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-black">
                      {thumbUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={thumbUrl}
                          alt={item.title}
                          width={320}
                          height={180}
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-slate-300">
                          <Film className="h-6 w-6" aria-hidden="true" />
                        </div>
                      )}
                      <span className="absolute top-2 left-2 flex items-center gap-1 rounded-md bg-black/85 px-2 py-0.5 text-[10px] font-semibold text-white">
                        <span style={{ color: p.color }} aria-hidden="true">
                          <PlatformIcon
                            platform={item.platformId}
                            className="h-3 w-3"
                          />
                        </span>
                        {p.shortName}
                      </span>
                      <span className="absolute right-2 bottom-2 rounded-md bg-violet-700 px-2 py-0.5 text-[10px] font-bold text-white">
                        {item.downloadedFormat}
                      </span>
                    </div>

                    <h3 className="mt-2.5 line-clamp-2 text-xs font-semibold text-white">
                      {item.title}
                    </h3>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2.5 text-[11px] text-slate-300">
                    <span>{formatDuration(item.duration)}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setUrl(item.url);
                        handleExtract(item.url);
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                      className="flex items-center gap-1 font-semibold text-violet-200 hover:text-white"
                    >
                      <RotateCcw className="h-3 w-3" aria-hidden="true" />
                      <span>Load Again</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
