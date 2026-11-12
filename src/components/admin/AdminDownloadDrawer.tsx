"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Eye,
  Film,
  Headphones,
  Loader2,
  Music,
  Play,
  RefreshCw,
  ShieldCheck,
  ThumbsUp,
  Video,
  Volume2,
  X,
} from "lucide-react";
import { PLATFORMS, PlatformId, formatBytes } from "@/lib/platforms";
import type {
  AudioFormatOption,
  ExtractedMediaInfo,
  VideoFormatOption,
} from "@/lib/types";
import { PlatformIcon } from "@/components/PlatformIcons";

export interface AdminDrawerMediaTarget {
  url: string;
  title?: string;
  uploader?: string;
  thumbnail?: string;
  platformId?: PlatformId;
  preferredMode?: "video" | "audio";
}

interface AdminDownloadDrawerProps {
  target: AdminDrawerMediaTarget | null;
  onClose: () => void;
}

const extractionCache = new Map<string, ExtractedMediaInfo>();

function formatCompactNumber(num: number | null | undefined): string | null {
  if (typeof num !== "number" || num <= 0) return null;
  return Intl.NumberFormat("en-US", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(num);
}

export function AdminDownloadDrawer({
  target,
  onClose,
}: AdminDownloadDrawerProps) {
  const [mediaInfo, setMediaInfo] = useState<ExtractedMediaInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);

  const [mediaTab, setMediaTab] = useState<"video" | "audio">("video");
  const [selectedVideoId, setSelectedVideoId] = useState<string>("");
  const [selectedAudioId, setSelectedAudioId] = useState<string>("");
  const [showPreviewPlayer, setShowPreviewPlayer] = useState(false);

  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadPhase, setDownloadPhase] = useState<string>("");
  const [downloadedBytes, setDownloadedBytes] = useState<number>(0);
  const [totalBytes, setTotalBytes] = useState<number | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [downloadSuccess, setDownloadSuccess] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  const applyExtractedInfo = (
    info: ExtractedMediaInfo,
    preferredMode?: "video" | "audio"
  ) => {
    setMediaInfo(info);
    setShowPreviewPlayer(false);

    if (preferredMode === "audio" && info.audioFormats.length > 0) {
      setMediaTab("audio");
    } else {
      setMediaTab("video");
    }

    if (info.videoFormats.length > 0) {
      const preferredVideo =
        info.videoFormats.find((v) => v.height === 1080) ||
        info.videoFormats[0];
      setSelectedVideoId(preferredVideo.id);
    } else {
      setSelectedVideoId("");
    }

    if (info.audioFormats.length > 0) {
      setSelectedAudioId(info.audioFormats[0].id);
    } else {
      setSelectedAudioId("");
    }
  };

  const loadFormats = async (
    mediaTarget: AdminDrawerMediaTarget,
    forceRefresh = false
  ) => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setExtractError(null);
    setDownloadError(null);
    setDownloadSuccess(null);

    if (!forceRefresh) {
      const cached = extractionCache.get(mediaTarget.url);
      if (cached) {
        applyExtractedInfo(cached, mediaTarget.preferredMode);
        setLoading(false);
        return;
      }
    }

    setMediaInfo(null);
    setLoading(true);

    try {
      const res = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: mediaTarget.url,
          adminExtract: true,
        }),
        signal: controller.signal,
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          data?.error || "Could not extract media formats from this URL."
        );
      }

      const info = data as ExtractedMediaInfo;
      extractionCache.set(mediaTarget.url, info);
      applyExtractedInfo(info, mediaTarget.preferredMode);
    } catch (err: unknown) {
      if (controller.signal.aborted) return;
      setExtractError(
        err instanceof Error
          ? err.message
          : "Unable to analyze this URL. Please verify the link is public."
      );
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    if (!target) {
      abortRef.current?.abort();
      setMediaInfo(null);
      setExtractError(null);
      setDownloadError(null);
      setDownloadSuccess(null);
      setShowPreviewPlayer(false);
      return;
    }

    loadFormats(target, false);

    return () => {
      abortRef.current?.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target?.url]);

  useEffect(() => {
    if (!target) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !downloadingId) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [target, downloadingId, onClose]);

  if (!target) return null;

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
    setDownloadError(null);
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
          adminDownload: true,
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
    } catch (err: unknown) {
      setDownloadError(
        err instanceof Error
          ? err.message
          : "Download failed. Please try another quality or format."
      );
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

  const activePlatformId =
    mediaInfo?.platformId || target.platformId || "universal";
  const platformCfg = PLATFORMS[activePlatformId] || PLATFORMS.universal;

  const rawThumb = mediaInfo?.thumbnail || target.thumbnail || null;
  const proxiedThumbnail = rawThumb
    ? `/api/proxy-image?url=${encodeURIComponent(rawThumb)}`
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-xs"
      onClick={() => {
        if (!downloadingId) onClose();
      }}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Media Download Menu"
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-xl flex-col border-l border-white/15 bg-[#0b0e18] text-slate-100 shadow-2xl"
      >
        {/* Top Drawer Header */}
        <div className="flex items-center justify-between border-b border-white/10 bg-[#080a12] px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              style={{ color: platformCfg.color }}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04]"
            >
              <PlatformIcon platform={platformCfg.id} className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <h3 className="truncate text-sm font-bold text-white">
                Download Media
              </h3>
              <p className="truncate font-mono text-[11px] text-slate-400">
                {target.url}
              </p>
            </div>
          </div>

          <div className="ml-3 flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              disabled={loading || Boolean(downloadingId)}
              onClick={() => loadFormats(target, true)}
              title="Re-extract formats"
              className="rounded-lg border border-white/10 bg-white/[0.04] p-2 text-slate-300 transition hover:border-white/25 hover:text-white disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
            </button>
            <button
              type="button"
              disabled={Boolean(downloadingId)}
              onClick={onClose}
              aria-label="Close download drawer"
              className="rounded-lg border border-white/10 bg-white/[0.04] p-2 text-slate-300 transition hover:border-white/25 hover:text-white disabled:opacity-50"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Body (Mirrors Root MediaWorkspace Experience) */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {/* Media Preview Card */}
          <div className="rounded-2xl border border-white/15 bg-[#060811] p-4">
            <div className="group relative aspect-video w-full overflow-hidden rounded-xl border border-white/15 bg-black shadow-inner">
              {showPreviewPlayer && mediaInfo?.previewStreamUrl ? (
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
                    alt={mediaInfo?.title || target.title || "Media preview"}
                    className="h-full w-full object-cover"
                    onError={(e) => {
                      if (rawThumb && e.currentTarget.src !== rawThumb) {
                        e.currentTarget.src = rawThumb;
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
                  <Film className="h-9 w-9 text-violet-300" />
                  <span className="text-xs">
                    {loading ? "Fetching media preview..." : "Media Stream Ready"}
                  </span>
                </div>
              )}

              {/* Top Left Platform Pill */}
              <div className="absolute top-3 left-3 flex items-center gap-1.5 rounded-lg border border-white/20 bg-black/85 px-2.5 py-1 text-xs font-semibold text-white">
                <span style={{ color: platformCfg.color }}>
                  <PlatformIcon
                    platform={platformCfg.id}
                    className="h-3.5 w-3.5"
                  />
                </span>
                <span>{platformCfg.name}</span>
              </div>

              {/* Top Right Max Resolution Pill */}
              {mediaInfo?.maxHeight && (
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
              {mediaInfo?.durationString && (
                <div className="absolute right-3 bottom-3 flex items-center gap-1 rounded-lg bg-black/85 px-2.5 py-1 text-xs font-semibold text-white">
                  <Clock className="h-3 w-3 text-cyan-300" />
                  <span>{mediaInfo.durationString}</span>
                </div>
              )}

              {/* Preview Stream Button */}
              {!showPreviewPlayer && mediaInfo?.previewStreamUrl && (
                <button
                  type="button"
                  onClick={() => setShowPreviewPlayer(true)}
                  className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-lg border border-white/25 bg-black/85 px-3 py-1 text-xs font-semibold text-white transition hover:bg-violet-700"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>Preview Stream</span>
                </button>
              )}
            </div>

            <h4 className="mt-3.5 line-clamp-2 text-base font-bold leading-snug text-white">
              {mediaInfo?.title || target.title || target.url}
            </h4>

            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-300">
              {(mediaInfo?.uploader || target.uploader) && (
                <span className="font-semibold text-violet-200">
                  By {mediaInfo?.uploader || target.uploader}
                </span>
              )}
              {formatCompactNumber(mediaInfo?.viewCount) && (
                <span className="inline-flex items-center gap-1">
                  <Eye className="h-3.5 w-3.5" />
                  {formatCompactNumber(mediaInfo?.viewCount)} views
                </span>
              )}
              {formatCompactNumber(mediaInfo?.likeCount) && (
                <span className="inline-flex items-center gap-1">
                  <ThumbsUp className="h-3.5 w-3.5" />
                  {formatCompactNumber(mediaInfo?.likeCount)} likes
                </span>
              )}
            </div>

            <div className="mt-3.5 flex items-center justify-between border-t border-white/10 pt-3 text-xs text-slate-300">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                <span>Auto Audio+Video Muxing Enabled</span>
              </span>
              <a
                href={mediaInfo?.webpageUrl || target.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-violet-200 hover:underline"
              >
                <span>Source</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>

          {/* Extraction Loading State */}
          {loading && (
            <div className="flex flex-col items-center justify-center gap-2.5 rounded-2xl border border-white/10 bg-[#060811] py-12 text-center">
              <Loader2 className="h-6 w-6 animate-spin text-violet-400" />
              <p className="text-sm font-semibold text-white">
                Extracting available video &amp; audio streams...
              </p>
              <p className="text-xs text-slate-400">
                Fetching 4K / 1080p / 720p MP4 &amp; Studio MP3 formats via yt-dlp
              </p>
            </div>
          )}

          {/* Extraction Error */}
          {extractError && !loading && (
            <div className="rounded-2xl border border-rose-500/40 bg-rose-950/60 p-4 text-xs text-rose-100">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
                <div className="flex-1">
                  <p className="font-bold text-white">Media Extraction Failed</p>
                  <p className="mt-1 leading-relaxed text-rose-200">
                    {extractError}
                  </p>
                  <button
                    type="button"
                    onClick={() => loadFormats(target, true)}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-rose-400/40 bg-rose-500/20 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-500/30"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Retry Extraction
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Download Alerts */}
          {downloadError && (
            <div className="flex items-start justify-between gap-2 rounded-xl border border-rose-500/40 bg-rose-950/70 p-3.5 text-xs text-rose-100">
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
                <span>{downloadError}</span>
              </div>
              <button
                type="button"
                onClick={() => setDownloadError(null)}
                className="text-rose-200 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {downloadSuccess && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/70 p-3.5 text-xs text-emerald-100">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" />
                <span>{downloadSuccess}</span>
              </div>
              <button
                type="button"
                onClick={() => setDownloadSuccess(null)}
                className="text-emerald-200 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Root-Identical Video / Audio Mode Switcher & Format Cards */}
          {mediaInfo && !loading && (
            <div className="space-y-4">
              <div
                role="tablist"
                aria-label="Media format type"
                className="grid grid-cols-2 gap-2 rounded-2xl border border-white/15 bg-black/60 p-1.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mediaTab === "video"}
                  onClick={() => setMediaTab("video")}
                  className={`flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-colors ${
                    mediaTab === "video"
                      ? "bg-violet-700 text-white shadow-md"
                      : "text-slate-200 hover:text-white"
                  }`}
                >
                  <Video className="h-4 w-4" />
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
                  className={`flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-colors ${
                    mediaTab === "audio"
                      ? "bg-sky-700 text-white shadow-md"
                      : "text-slate-200 hover:text-white"
                  }`}
                >
                  <Music className="h-4 w-4" />
                  <span>Audio (MP3 / WAV)</span>
                  <span className="rounded-full bg-black/40 px-2 py-0.5 text-[10px] text-white">
                    {mediaInfo.audioFormats.length}
                  </span>
                </button>
              </div>

              {mediaTab === "video" ? (
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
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
                            <span className="truncate text-xs font-bold text-white">
                              {vFmt.label}
                            </span>
                          </div>

                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-300">
                            <span className="font-semibold uppercase text-white">
                              {vFmt.ext}
                            </span>
                            <span>•</span>
                            <span>{vFmt.resolution}</span>
                            {vFmt.fps && vFmt.fps > 30 && (
                              <>
                                <span>•</span>
                                <span className="font-semibold text-cyan-200">
                                  {vFmt.fps}fps
                                </span>
                              </>
                            )}
                            <span>•</span>
                            <span className="flex items-center gap-0.5 text-emerald-300">
                              <Volume2 className="h-3 w-3" />
                              <span>Audio</span>
                            </span>
                            <span>•</span>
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
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                            isSelected
                              ? "border-violet-400/50 bg-violet-700 text-white hover:bg-violet-600"
                              : "border-white/20 bg-white/[0.06] text-white hover:border-violet-400/50 hover:bg-violet-700"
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
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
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
                            <span className="truncate text-xs font-bold text-white">
                              {aFmt.label}
                            </span>
                          </div>

                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-300">
                            <span className="font-semibold text-cyan-200">
                              {aFmt.qualityTag}
                            </span>
                            <span>•</span>
                            <span>{aFmt.acodec}</span>
                            <span>•</span>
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
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                            isSelected
                              ? "border-cyan-400/50 bg-sky-700 text-white hover:bg-sky-600"
                              : "border-white/20 bg-white/[0.06] text-white hover:border-cyan-400/50 hover:bg-sky-700"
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
          )}
        </div>

        {/* Sticky Bottom Download Bar (Mirrors Root Primary Action) */}
        {mediaInfo && !loading && (
          <div className="border-t border-white/15 bg-[#080a12] px-5 py-4">
            {downloadingId && (
              <div
                role="status"
                aria-live="polite"
                className="mb-3 rounded-xl border border-violet-400/40 bg-violet-950/70 p-3"
              >
                <div className="flex items-center justify-between text-xs font-semibold text-violet-100">
                  <span className="flex items-center gap-2 truncate pr-2">
                    <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-cyan-300" />
                    <span className="truncate">{downloadPhase}</span>
                  </span>
                  {downloadedBytes > 0 && (
                    <span className="shrink-0 font-mono text-cyan-200">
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
                              Math.round((downloadedBytes / totalBytes) * 100)
                            )}%`
                          : "65%",
                    }}
                  />
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0 text-xs text-slate-300">
                {mediaTab === "video" && selectedVideoObj ? (
                  <p className="truncate">
                    Selected:{" "}
                    <strong className="text-white">
                      {selectedVideoObj.label}
                    </strong>{" "}
                    ({selectedVideoObj.resolution} •{" "}
                    {formatBytes(selectedVideoObj.filesize)})
                  </p>
                ) : mediaTab === "audio" && selectedAudioObj ? (
                  <p className="truncate">
                    Selected:{" "}
                    <strong className="text-white">
                      {selectedAudioObj.label}
                    </strong>{" "}
                    ({formatBytes(selectedAudioObj.filesize)})
                  </p>
                ) : null}
              </div>

              <button
                type="button"
                disabled={Boolean(downloadingId)}
                onClick={() =>
                  triggerDownload(mediaTab, selectedVideoObj, selectedAudioObj)
                }
                className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border border-violet-400/30 px-5 py-2.5 text-xs font-bold text-white shadow-lg transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-60 ${
                  mediaTab === "video"
                    ? "bg-violet-700 bg-gradient-to-r from-violet-700 via-indigo-700 to-blue-700"
                    : "bg-sky-700 bg-gradient-to-r from-sky-700 via-blue-700 to-indigo-700"
                }`}
              >
                {downloadingId ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Processing...</span>
                  </>
                ) : (
                  <>
                    <Download className="h-3.5 w-3.5" />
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
        )}
      </aside>
    </div>
  );
}
