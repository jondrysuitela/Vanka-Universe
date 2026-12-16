"use client";

import { useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

import type { GalleryItem } from "@/lib/birthday/gallery/client-sync";
import { STAR_PATH } from "./StoryAmbient";
import FaceCoverImage from "@/components/birthday/FaceCoverImage";

export interface StorybookGalleryProps {
  /** Items to show (the caller passes the honest placeholder when empty). */
  items: GalleryItem[];
  isPlaceholder: (item: GalleryItem) => boolean;
  caption: (item: GalleryItem) => string;
  /** Media filling the picture (image, video or placeholder). */
  renderMedia: (item: GalleryItem, active: boolean) => ReactNode;
  /** Thumbnail image URL, or null when the item has no image thumbnail. */
  thumbSrc: (item: GalleryItem) => string | null;
}

/**
 * Storybook gallery (age 3): a fairy-tale album. Each memory is one spread of
 * an open book — the picture on the left page, its caption on the right —
 * and turning to another memory turns the page. Below the book, every memory
 * is a small page you can jump to. Same navigation as the scrapbook gallery:
 * click the picture for the next one, or pick a page.
 */
export default function StorybookGallery({
  items,
  isPlaceholder,
  caption,
  renderMedia,
  thumbSrc,
}: StorybookGalleryProps) {
  const reduce = useReducedMotion();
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
    <div data-testid="story-album" className="flex w-full max-w-4xl flex-col items-center gap-6">
      {/* The open book. */}
      <div className="relative w-full" style={{ perspective: 1600 }}>
        <div className="absolute inset-x-[3%] -bottom-3 h-6 rounded-[50%] bg-black/50 blur-md" />
        <div className="relative rounded-xl border border-[color:var(--vu-accent)]/40 bg-gradient-to-br from-[color:var(--vu-secondary)] to-[color:var(--vu-box-end)] p-2 shadow-[0_30px_70px_-30px_rgba(0,0,0,0.95)] sm:p-3">
          <AnimatePresence initial={false} mode="wait" custom={direction}>
            <motion.div
              key={current.id}
              data-testid="story-spread"
              data-gallery-item-id={current.id}
              className="relative grid grid-cols-1 overflow-hidden rounded-lg bg-[color:var(--vu-text)] sm:grid-cols-2"
              style={{ transformOrigin: direction === 1 ? "left center" : "right center" }}
              initial={reduce ? { opacity: 0 } : { opacity: 0, rotateY: direction === 1 ? 35 : -35 }}
              animate={reduce ? { opacity: 1 } : { opacity: 1, rotateY: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, rotateY: direction === 1 ? -25 : 25 }}
              transition={{ duration: reduce ? 0 : 0.55, ease: "easeInOut" }}
            >
              {/* Gutter shadow between the two pages. */}
              <div className="pointer-events-none absolute inset-y-0 left-1/2 z-10 hidden w-10 -translate-x-1/2 bg-gradient-to-r from-black/0 via-black/20 to-black/0 sm:block" />

              {/* Left page: the picture. */}
              <div className="relative p-4 sm:p-6">
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-md border-4 border-double border-[color:var(--vu-accent-deep)]/60 bg-[#17130f]">
                  {renderMedia(current, true)}
                  {real && current.kind === "image" && (
                    <button
                      type="button"
                      onClick={goNext}
                      disabled={count <= 1}
                      aria-label={`Foto berikutnya: ${caption(current)}`}
                      title="Klik foto untuk membalik halaman"
                      className="absolute inset-0 z-20 cursor-pointer focus-visible:outline-2 focus-visible:outline-[color:var(--vu-accent-deep)] disabled:cursor-default"
                    />
                  )}
                </div>
              </div>

              {/* Right page: the story of the picture. */}
              <div className="relative flex flex-col items-center justify-center gap-3 px-6 pb-6 text-center sm:py-6">
                <svg viewBox="-1.1 -1.1 2.2 2.2" className="h-6 w-6">
                  <path d={STAR_PATH} style={{ fill: "var(--vu-accent-deep)" }} />
                </svg>
                <span className="font-sans text-[0.62rem] font-semibold uppercase tracking-[0.35em] text-[color:var(--vu-primary)]/60">
                  {real ? `Halaman ${safeIndex + 1} dari ${count}` : "Halaman pertama"}
                </span>
                <p className="max-w-xs font-script text-2xl leading-tight text-[color:var(--vu-primary)] sm:text-3xl">
                  {real ? caption(current) : "Kisah ini menunggu gambar pertamanya"}
                </p>
                <svg viewBox="0 0 80 8" className="w-20">
                  <path d="M0 4 H30 M50 4 H80" style={{ stroke: "var(--vu-accent-deep)" }} strokeOpacity="0.6" strokeWidth="1" />
                  <circle cx="40" cy="4" r="2.4" style={{ fill: "var(--vu-accent-deep)" }} />
                </svg>
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {/* Navigation: previous page, every page, next page. */}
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

        <div className="flex flex-1 flex-wrap items-end justify-center gap-2" role="group" aria-label="Thumbnail galeri">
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
                data-testid="story-page-tab"
                className={`relative h-14 w-11 overflow-hidden rounded-r-md rounded-l-sm border bg-[color:var(--vu-text)] p-1 transition duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--vu-accent)] ${
                  active
                    ? "-translate-y-1.5 border-[color:var(--vu-accent)] shadow-[0_0_18px_-4px_rgba(var(--vu-accent-rgb),0.9)]"
                    : "border-white/20 opacity-70 hover:-translate-y-1 hover:opacity-100"
                }`}
              >
                <span className="relative block h-full w-full overflow-hidden rounded-sm bg-[color:var(--vu-primary)]">
                  {src ? (
                    <FaceCoverImage src={src} alt="" sizes="44px" />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center text-[0.6rem] text-[color:var(--vu-accent-soft)]">
                      {!isPlaceholder(item) && item.kind === "video" ? "▶" : "✦"}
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
