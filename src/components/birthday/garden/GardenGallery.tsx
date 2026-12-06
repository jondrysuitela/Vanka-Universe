"use client";

import { useState, type ReactNode } from "react";
import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

import type { GalleryItem } from "@/lib/birthday/gallery/client-sync";

/** Petal angles of the bloom around the active photo. */
const BLOOM_PETALS = Array.from({ length: 12 }, (_, index) => index * 30);
/** Petal angles of the small flower around each thumbnail. */
const BUD_PETALS = [0, 60, 120, 180, 240, 300];

export interface GardenGalleryProps {
  /** Items to show (the caller passes the honest placeholder when empty). */
  items: GalleryItem[];
  isPlaceholder: (item: GalleryItem) => boolean;
  caption: (item: GalleryItem) => string;
  /** Media filling a frame (image, video or placeholder). */
  renderMedia: (item: GalleryItem, active: boolean) => ReactNode;
  /** Thumbnail image URL, or null when the item has no image thumbnail. */
  thumbSrc: (item: GalleryItem) => string | null;
}

/**
 * Garden gallery (age 2): a flower board. The current memory blooms in the
 * middle — the photo sits in the heart of a large flower — and every memory
 * is a small flower on a vine below it. Same navigation as the scrapbook
 * gallery: click the photo for the next one, or pick a flower.
 */
export default function GardenGallery({
  items,
  isPlaceholder,
  caption,
  renderMedia,
  thumbSrc,
}: GardenGalleryProps) {
  const reduce = useReducedMotion();
  const [index, setIndex] = useState(0);
  const count = items.length;
  const safeIndex = Math.min(index, count - 1);
  const current = items[safeIndex];
  const real = !isPlaceholder(current);

  const goPrev = () => setIndex((i) => (i - 1 + count) % count);
  const goNext = () => setIndex((i) => (i + 1) % count);

  return (
    <div
      data-testid="garden-flower-board"
      className="relative flex w-full max-w-3xl flex-col items-center gap-6 overflow-hidden rounded-[2.5rem] border border-[color:var(--vu-accent)]/25 bg-gradient-to-b from-[color:var(--vu-surface)]/70 to-[color:var(--vu-void)]/60 px-4 pb-6 pt-8 backdrop-blur-sm sm:px-8"
    >
      {/* Vine along the top edge of the board. */}
      <svg aria-hidden="true" viewBox="0 0 400 24" preserveAspectRatio="none" className="absolute inset-x-0 top-0 h-6 w-full">
        <path d="M0 12 C 50 2, 100 22, 150 12 S 250 2, 300 12 S 380 22, 400 10" fill="none" style={{ stroke: "var(--vu-box-top)" }} strokeWidth="2" />
        {[40, 120, 200, 280, 360].map((x, i) => (
          <ellipse key={x} cx={x} cy={i % 2 ? 16 : 7} rx="7" ry="3.5" transform={`rotate(${i % 2 ? 25 : -25} ${x} ${i % 2 ? 16 : 7})`} style={{ fill: "var(--vu-box-top)" }} />
        ))}
      </svg>

      {/* The blooming memory. */}
      <div data-testid="garden-bloom" className="relative aspect-square w-[min(78vw,26rem)]">
        <motion.svg
          aria-hidden="true"
          viewBox="-100 -100 200 200"
          className="absolute inset-0 h-full w-full"
          animate={reduce ? undefined : { rotate: [0, 6, 0] }}
          transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }}
        >
          {BLOOM_PETALS.map((angle, i) => (
            <ellipse
              key={angle}
              cx="0"
              cy="-70"
              rx="22"
              ry="30"
              transform={`rotate(${angle})`}
              style={{
                fill: i % 2 ? "var(--vu-accent-pale)" : "var(--vu-accent)",
                stroke: "var(--vu-accent-deep)",
                strokeOpacity: 0.3,
              }}
              opacity="0.92"
            />
          ))}
        </motion.svg>

        <div className="absolute inset-[16%] overflow-hidden rounded-full border-4 border-[color:var(--vu-accent-cream)]/80 bg-[#17130f] shadow-[0_0_40px_-6px_rgba(var(--vu-accent-rgb),0.7)]">
          <AnimatePresence initial={false} mode="wait">
            <motion.div
              key={current.id}
              data-testid="garden-bloom-photo"
              data-gallery-item-id={current.id}
              className="absolute inset-0"
              initial={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.6, rotate: -18 }}
              animate={reduce ? { opacity: 1 } : { opacity: 1, scale: 1, rotate: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, scale: 0.85, rotate: 12 }}
              transition={{ duration: reduce ? 0 : 0.6, ease: "easeOut" }}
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
              className="absolute inset-0 z-20 cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-[color:var(--vu-accent-soft)] disabled:cursor-default"
            />
          )}
        </div>
      </div>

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

      {/* Every memory is a small flower on the vine. */}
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

        <div className="relative flex flex-1 flex-wrap items-center justify-center gap-3" role="group" aria-label="Thumbnail galeri">
          <svg aria-hidden="true" viewBox="0 0 100 10" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 top-1/2 h-3 w-full -translate-y-1/2">
            <path d="M0 5 C 20 0, 40 10, 60 5 S 90 0, 100 5" fill="none" style={{ stroke: "var(--vu-box-top)" }} strokeWidth="0.8" vectorEffect="non-scaling-stroke" />
          </svg>
          {items.map((item, i) => {
            const active = i === safeIndex;
            const src = thumbSrc(item);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Tampilkan: ${caption(item)}`}
                aria-current={active ? "true" : undefined}
                data-testid="garden-flower-thumb"
                className={`relative h-14 w-14 transition duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--vu-accent)] ${
                  active ? "scale-125" : "opacity-75 hover:scale-110 hover:opacity-100"
                }`}
              >
                <svg aria-hidden="true" viewBox="-30 -30 60 60" className="absolute inset-0 h-full w-full">
                  {BUD_PETALS.map((angle) => (
                    <ellipse
                      key={angle}
                      cx="0"
                      cy="-19"
                      rx="9"
                      ry="11"
                      transform={`rotate(${angle})`}
                      style={{ fill: active ? "var(--vu-accent)" : "var(--vu-accent-pale)" }}
                    />
                  ))}
                </svg>
                <span className="absolute inset-[22%] overflow-hidden rounded-full border-2 border-[color:var(--vu-accent-cream)] bg-[color:var(--vu-primary)]">
                  {src ? (
                    <Image src={src} alt="" fill sizes="40px" className="object-cover" unoptimized />
                  ) : (
                    <span className="flex h-full w-full items-center justify-center text-[0.6rem] text-[color:var(--vu-accent-soft)]">
                      {!isPlaceholder(item) && item.kind === "video" ? "▶" : "✿"}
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
