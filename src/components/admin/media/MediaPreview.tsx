"use client";

import { useState } from "react";

/**
 * Square-ish preview of a stored media file for admin grids.
 *
 * Photos load lazily from the private media endpoint. A video shows a still
 * tile with a play button and only creates its player when it is clicked, so a
 * grid of videos does not open a dozen half-loaded players at once.
 */
export default function MediaPreview({
  id,
  kind,
  label,
  className = "aspect-square",
}: {
  id: string;
  kind: "image" | "video";
  label: string;
  className?: string;
}) {
  const [playing, setPlaying] = useState(false);
  const src = `/api/media/${id}`;

  return (
    <div className={`relative w-full overflow-hidden bg-black/40 ${className}`}>
      {kind === "image" ? (
        // Private endpoint; next/image cannot attach the session cookie through
        // the optimizer, so <img> is used, lazily so a long list does not
        // download everything at once.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={label}
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : playing ? (
        <video
          src={src}
          controls
          autoPlay
          playsInline
          aria-label={label}
          className="absolute inset-0 h-full w-full bg-black object-contain"
        />
      ) : (
        <button
          type="button"
          onClick={() => setPlaying(true)}
          aria-label={`Putar ${label}`}
          className="group absolute inset-0 flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#1a2140] to-[#070b1a] text-[#fdf3d8]/80 transition-colors hover:text-[#fdf3d8]"
        >
          <span className="flex h-12 w-12 items-center justify-center rounded-full border border-white/25 bg-white/10 transition group-hover:scale-105 group-hover:bg-white/15">
            <svg viewBox="0 0 24 24" aria-hidden="true" className="ml-0.5 h-5 w-5 fill-current">
              <path d="M8 5.5v13a1 1 0 0 0 1.5.87l11-6.5a1 1 0 0 0 0-1.74l-11-6.5A1 1 0 0 0 8 5.5Z" />
            </svg>
          </span>
          <span className="text-[0.65rem] uppercase tracking-[0.2em]">Video</span>
        </button>
      )}
    </div>
  );
}
