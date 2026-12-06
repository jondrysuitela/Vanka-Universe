"use client";

import { useRef, useState } from "react";

import {
  experienceMediaUrl,
  formatMemoryDate,
  type VisitorExperienceVideo,
} from "@/lib/archive/visitor";

/**
 * Memory video player for the private archive.
 *
 * One large "cinema" stage plays the selected video with the browser's own
 * controls (seek, volume, fullscreen, captions stay native and accessible).
 * When a video ends, the next one starts on its own. With more than one video
 * a playlist shows every video with a preview frame, its title and date.
 *
 * Media streams ONLY through the authenticated visitor proxy
 * (`experienceMediaUrl`); nothing is invented — a video without a title is
 * labelled by its number.
 */
export default function ArchiveVideoPlayer({ videos }: { videos: VisitorExperienceVideo[] }) {
  const [index, setIndex] = useState(0);
  const playerRef = useRef<HTMLVideoElement>(null);
  /** Set when the next video should start as soon as it is loaded. */
  const autoPlayNext = useRef(false);

  if (videos.length === 0) return null;
  const count = videos.length;
  const safeIndex = Math.min(index, count - 1);
  const current = videos[safeIndex];
  const date = formatMemoryDate(current.memoryDate);
  const label = (video: VisitorExperienceVideo, i: number) =>
    video.title || video.description || `Video kenangan ${i + 1}`;

  function select(next: number, play: boolean) {
    autoPlayNext.current = play;
    setIndex(((next % count) + count) % count);
  }

  return (
    <section aria-label="Video kenangan" className="space-y-5">
      <h2 className="text-center font-display text-2xl text-[#f6e3b2]">Video Kenangan</h2>

      <div className="overflow-hidden rounded-[1.75rem] border border-[#e9c67c]/30 bg-gradient-to-b from-[#0b1226] to-[#050814] p-2 shadow-[0_40px_90px_-40px_rgba(233,198,124,0.45)] sm:p-3">
        <div className="relative overflow-hidden rounded-[1.25rem] bg-black">
          <video
            key={current.mediaId}
            ref={playerRef}
            src={experienceMediaUrl(current.mediaId)}
            controls
            playsInline
            preload="metadata"
            aria-label={label(current, safeIndex)}
            className="aspect-video w-full bg-black object-contain"
            onLoadedData={() => {
              if (!autoPlayNext.current) return;
              autoPlayNext.current = false;
              void playerRef.current?.play().catch(() => {
                // Autoplay can be refused by the browser; the controls remain.
              });
            }}
            onEnded={() => {
              if (count > 1 && safeIndex < count - 1) select(safeIndex + 1, true);
            }}
          />
        </div>

        <div className="flex flex-col gap-4 px-3 pb-2 pt-4 sm:flex-row sm:items-start sm:justify-between sm:px-4">
          <div className="min-w-0 space-y-1.5">
            {count > 1 && (
              <p className="font-sans text-[0.62rem] uppercase tracking-[0.3em] text-[#e9c67c]/80">
                Video {safeIndex + 1} dari {count}
              </p>
            )}
            {current.title && (
              <h3 className="font-display text-xl leading-snug text-[#f6e3b2]">{current.title}</h3>
            )}
            {current.description && (
              <p className="max-w-2xl text-sm leading-relaxed text-white/75">{current.description}</p>
            )}
            {date && (
              <time dateTime={current.memoryDate ?? undefined} className="block text-xs text-white/55">
                {date}
              </time>
            )}
          </div>

          {count > 1 && (
            <div className="flex shrink-0 gap-2">
              <button
                type="button"
                onClick={() => select(safeIndex - 1, false)}
                aria-label="Video sebelumnya"
                className="rounded-full border border-white/20 px-4 py-2 font-sans text-xs uppercase tracking-[0.18em] text-white/75 transition hover:border-[#e9c67c] hover:text-[#f6e3b2] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#e9c67c]"
              >
                ← Prev
              </button>
              <button
                type="button"
                onClick={() => select(safeIndex + 1, false)}
                aria-label="Video berikutnya"
                className="rounded-full border border-white/20 px-4 py-2 font-sans text-xs uppercase tracking-[0.18em] text-white/75 transition hover:border-[#e9c67c] hover:text-[#f6e3b2] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#e9c67c]"
              >
                Next →
              </button>
            </div>
          )}
        </div>
      </div>

      {count > 1 && (
        <ol aria-label="Daftar video" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {videos.map((video, i) => {
            const active = i === safeIndex;
            const videoDate = formatMemoryDate(video.memoryDate);
            return (
              <li key={video.mediaId}>
                <button
                  type="button"
                  onClick={() => select(i, true)}
                  aria-label={`Putar: ${label(video, i)}`}
                  aria-current={active ? "true" : undefined}
                  className={`group block w-full overflow-hidden rounded-xl border text-left transition duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e9c67c] ${
                    active
                      ? "border-[#e9c67c] bg-[#e9c67c]/10 shadow-[0_0_24px_-8px_rgba(233,198,124,0.8)]"
                      : "border-white/10 bg-white/5 hover:border-white/30"
                  }`}
                >
                  <span className="relative block aspect-video bg-black">
                    {/* First frame as a preview; never played here. */}
                    <video
                      src={`${experienceMediaUrl(video.mediaId)}#t=0.1`}
                      muted
                      playsInline
                      preload="metadata"
                      aria-hidden="true"
                      tabIndex={-1}
                      className="pointer-events-none h-full w-full object-cover opacity-80 transition group-hover:opacity-100"
                    />
                    <span
                      aria-hidden="true"
                      className={`absolute inset-0 m-auto flex h-9 w-9 items-center justify-center rounded-full text-sm ${
                        active ? "bg-[#e9c67c] text-[#20160a]" : "bg-black/60 text-white"
                      }`}
                    >
                      ▶
                    </span>
                  </span>
                  <span className="block space-y-0.5 px-3 py-2">
                    <span className="block truncate text-xs font-medium text-[#f6e3b2]">
                      {video.title || `Video ${i + 1}`}
                    </span>
                    {videoDate && <span className="block text-[0.65rem] text-white/50">{videoDate}</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
