"use client";

import { useId, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

import type { GalleryItem } from "@/lib/birthday/gallery/client-sync";
import Cloud, { CloudShapes } from "./Cloud";
import FaceCoverImage from "@/components/birthday/FaceCoverImage";

export interface SkyGalleryProps {
  /** Items to show (the caller passes the honest placeholder when empty). */
  items: GalleryItem[];
  isPlaceholder: (item: GalleryItem) => boolean;
  caption: (item: GalleryItem) => string;
  /** Media filling the cloud (image, video or placeholder). */
  renderMedia: (item: GalleryItem, active: boolean) => ReactNode;
  /** Thumbnail image URL, or null when the item has no image thumbnail. */
  thumbSrc: (item: GalleryItem) => string | null;
}

/**
 * Sky gallery (age 4): a row of photo clouds. The current memory floats in a
 * big cloud-shaped window and drifts in from the side when it changes; every
 * memory is a small cloud in the row below. Same navigation as the scrapbook
 * gallery: click the photo for the next one, or pick a cloud.
 */
export default function SkyGallery({ items, isPlaceholder, caption, renderMedia, thumbSrc }: SkyGalleryProps) {
  const reduce = useReducedMotion();
  const clipId = `sky-cloud-clip-${useId().replace(/:/g, "")}`;
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const count = items.length;
  const safeIndex = Math.min(index, count - 1);
  const current = items[safeIndex];
  const real = !isPlaceholder(current);

  function goTo(next: number, dir: 1 | -1) {
    setDirection(dir);
    setIndex(((next % count) + count) % count);
  }
  const goPrev = () => goTo(safeIndex - 1, -1);
  const goNext = () => goTo(safeIndex + 1, 1);

  return (
    <div data-testid="sky-cloud-row" className="flex w-full max-w-3xl flex-col items-center gap-6">
      {/* Cloud outline used to clip the photos. */}
      <svg aria-hidden="true" width="0" height="0" className="absolute">
        <defs>
          <clipPath id={clipId} clipPathUnits="objectBoundingBox" transform="scale(0.005 0.008333)">
            <CloudShapes />
          </clipPath>
        </defs>
      </svg>

      {/* The big photo cloud, bobbing gently. */}
      <motion.div
        className="relative aspect-[5/3] w-[min(88vw,34rem)]"
        animate={reduce ? undefined : { y: [0, -8, 0] }}
        transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
      >
        <Cloud className="absolute inset-0 h-full w-full scale-[1.06] opacity-70" />
        <div className="absolute inset-0 bg-[#17130f]" style={{ clipPath: `url(#${clipId})` }}>
          <AnimatePresence initial={false} mode="wait">
            <motion.div
              key={current.id}
              data-testid="sky-photo-cloud"
              data-gallery-item-id={current.id}
              className="absolute inset-0"
              initial={reduce ? { opacity: 0 } : { opacity: 0, x: direction * 60 }}
              animate={reduce ? { opacity: 1 } : { opacity: 1, x: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, x: direction * -60 }}
              transition={{ duration: reduce ? 0 : 0.5, ease: "easeOut" }}
            >
              {renderMedia(current, true)}
            </motion.div>
          </AnimatePresence>
          {real && current.kind === "image" && (
            <button
              type="button"
              onClick={goNext}
              disabled={count <= 1}
              aria-label={`Foto berikutnya: ${caption(current)}`}
              title="Klik foto untuk melihat foto berikutnya"
              className="absolute inset-0 z-20 cursor-pointer focus-visible:outline-2 focus-visible:outline-[color:var(--vu-accent-soft)] disabled:cursor-default"
            />
          )}
        </div>
      </motion.div>

      {real && (
        <div className="flex flex-col items-center gap-1 text-center">
          <p className="max-w-md font-script text-2xl leading-tight text-[color:var(--vu-accent-script)] sm:text-3xl">
            {caption(current)}
          </p>
          <p className="font-sans text-[0.65rem] uppercase tracking-[0.25em] text-white/50">
            {safeIndex + 1} / {count}
          </p>
        </div>
      )}

      {/* Every memory is a small cloud in the row. */}
      <div className="flex w-full items-center justify-between gap-3">
        <button
          type="button"
          onClick={goPrev}
          disabled={count <= 1}
          aria-label="Foto atau video sebelumnya"
          className="rounded-full border border-white/20 px-4 py-2 font-sans text-xs uppercase tracking-[0.18em] text-white/70 transition duration-300 hover:border-[color:var(--vu-accent)] hover:text-[color:var(--vu-accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--vu-accent)] disabled:opacity-35"
        >
          ← Prev
        </button>

        <div className="flex flex-1 flex-wrap items-center justify-center gap-2" role="group" aria-label="Thumbnail galeri">
          {items.map((item, i) => {
            const active = i === safeIndex;
            const src = thumbSrc(item);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => goTo(i, i < safeIndex ? -1 : 1)}
                aria-label={`Tampilkan: ${caption(item)}`}
                aria-current={active ? "true" : undefined}
                data-testid="sky-thumb-cloud"
                className={`relative aspect-[5/3] w-16 transition duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--vu-accent)] ${
                  active ? "-translate-y-1.5 scale-110" : "opacity-70 hover:-translate-y-1 hover:opacity-100"
                }`}
              >
                <Cloud className="absolute inset-0 h-full w-full" tone={active ? "var(--vu-text)" : "var(--vu-accent-pale)"} />
                <span
                  className="absolute inset-[12%] overflow-hidden bg-[color:var(--vu-primary)]"
                  style={{ clipPath: `url(#${clipId})` }}
                >
                  {src ? (
                    <FaceCoverImage src={src} alt="" sizes="64px" />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center text-[0.6rem] text-[color:var(--vu-accent-soft)]">
                      {!isPlaceholder(item) && item.kind === "video" ? "▶" : "☁"}
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={goNext}
          disabled={count <= 1}
          aria-label="Foto atau video berikutnya"
          className="rounded-full border border-white/20 px-4 py-2 font-sans text-xs uppercase tracking-[0.18em] text-white/70 transition duration-300 hover:border-[color:var(--vu-accent)] hover:text-[color:var(--vu-accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--vu-accent)] disabled:opacity-35"
        >
          Next →
        </button>
      </div>
    </div>
  );
}
