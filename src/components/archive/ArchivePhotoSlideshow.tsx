"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import { AnimatePresence, motion, useReducedMotion, type PanInfo } from "framer-motion";

import {
  experienceMediaUrl,
  formatMemoryDate,
  type VisitorExperiencePhoto,
} from "@/lib/archive/visitor";
import { usePreloadImages } from "@/lib/media/preload";

/** Seconds each photo stays on screen while the slideshow plays. */
export const SLIDE_SECONDS = 5;
/** Horizontal drag distance (px) that counts as a swipe. */
const SWIPE_PX = 60;

/**
 * Photo slideshow for the private archive.
 *
 * - A large stage shows one photo at a time over a soft blurred copy of itself,
 *   sliding in the direction of travel (a plain fade under reduced motion).
 * - Arrows, keyboard ←/→, swipe, or a thumbnail move between photos; the
 *   slideshow can play on its own (every `SLIDE_SECONDS`) and be paused.
 * - "Layar penuh" opens the photo full-screen with the same controls; Esc
 *   closes it.
 *
 * Images stream ONLY through the authenticated visitor proxy; each photo shows
 * its own title, description and date when present — nothing is invented.
 */
export default function ArchivePhotoSlideshow({ photos }: { photos: VisitorExperiencePhoto[] }) {
  const reduce = useReducedMotion();
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [playing, setPlaying] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const stripRef = useRef<HTMLOListElement>(null);
  /** Set while a swipe is under way, so the click that ends it is not a tap. */
  const dragged = useRef(false);

  const count = photos.length;
  const safeIndex = Math.min(index, Math.max(count - 1, 0));

  const goTo = useCallback(
    (next: number, dir: 1 | -1) => {
      if (count === 0) return;
      setDirection(dir);
      setIndex(((next % count) + count) % count);
    },
    [count],
  );
  const goPrev = useCallback(() => goTo(safeIndex - 1, -1), [goTo, safeIndex]);
  const goNext = useCallback(() => goTo(safeIndex + 1, 1), [goTo, safeIndex]);

  // The next and previous photos download in the background, so moving on
  // shows them at once instead of starting the download then.
  const neighbours =
    count > 1
      ? [...new Set([safeIndex + 1, safeIndex - 1, safeIndex + 2].map((i) => ((i % count) + count) % count))]
          .filter((i) => i !== safeIndex)
          .map((i) => experienceMediaUrl(photos[i].mediaId))
      : [];
  usePreloadImages(neighbours, 300);

  // Autoplay: advance after SLIDE_SECONDS while playing.
  useEffect(() => {
    if (!playing || count <= 1) return;
    const timer = window.setTimeout(goNext, SLIDE_SECONDS * 1000);
    return () => window.clearTimeout(timer);
  }, [playing, count, goNext, safeIndex]);

  // Keep the active thumbnail in view.
  useEffect(() => {
    const strip = stripRef.current;
    const active = strip?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!strip || !active || typeof strip.scrollTo !== "function") return;
    strip.scrollTo({
      left: active.offsetLeft - strip.clientWidth / 2 + active.clientWidth / 2,
      behavior: reduce ? "auto" : "smooth",
    });
  }, [safeIndex, reduce]);

  // Esc closes the full-screen view.
  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") setFullscreen(false);
      if (event.key === "ArrowLeft") goPrev();
      if (event.key === "ArrowRight") goNext();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fullscreen, goPrev, goNext]);

  if (count === 0) return null;
  const current = photos[safeIndex];
  const date = formatMemoryDate(current.memoryDate);
  const alt = current.title || current.description || "Foto kenangan";
  const src = experienceMediaUrl(current.mediaId);
  const many = count > 1;

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      goPrev();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      goNext();
    }
  }

  function onDragEnd(_: unknown, info: PanInfo) {
    if (info.offset.x <= -SWIPE_PX) goNext();
    else if (info.offset.x >= SWIPE_PX) goPrev();
  }

  // Parallax: the frame slides a full width while the photo inside it moves a
  // little the other way and settles from a slight zoom, so the photo seems to
  // sit deeper than its frame. Under reduced motion it is a plain fade.
  const ease = [0.22, 1, 0.36, 1] as const;
  const frameVariants = reduce
    ? { enter: { opacity: 0 }, center: { opacity: 1 }, leave: { opacity: 0 } }
    : {
        enter: (dir: number) => ({ x: `${dir * 100}%` }),
        center: { x: "0%" },
        leave: (dir: number) => ({ x: `${dir * -100}%` }),
      };
  const photoVariants = reduce
    ? { enter: {}, center: {}, leave: {} }
    : {
        enter: (dir: number) => ({ x: `${dir * -45}%`, scale: 1.12 }),
        center: { x: "0%", scale: 1 },
        leave: (dir: number) => ({ x: `${dir * 45}%`, scale: 1.06 }),
      };
  const backdropVariants = {
    enter: (dir: number) => (reduce ? { opacity: 0 } : { opacity: 0, x: `${dir * 12}%` }),
    center: { opacity: 0.45, x: "0%" },
    leave: (dir: number) => (reduce ? { opacity: 0 } : { opacity: 0, x: `${dir * -12}%` }),
  };
  const slideTransition = { duration: reduce ? 0.25 : 0.9, ease };

  // A tap on the left or right part of the photo moves back or on, unless the
  // tap ended a swipe.
  function onStageClick(event: MouseEvent<HTMLDivElement>) {
    if (!many || dragged.current) {
      dragged.current = false;
      return;
    }
    if ((event.target as Element).closest("button")) return;
    const box = event.currentTarget.getBoundingClientRect();
    if (box.width === 0) return;
    if (event.clientX - box.left < box.width / 2) goPrev();
    else goNext();
  }

  const arrow =
    "absolute top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-white/25 bg-black/45 text-lg text-white backdrop-blur-md transition hover:border-[#e9c67c] hover:text-[#f6e3b2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e9c67c]";
  const pill =
    "rounded-full border border-white/20 bg-black/40 px-4 py-2 font-sans text-[0.65rem] font-semibold uppercase tracking-[0.2em] text-white/85 backdrop-blur-md transition hover:border-[#e9c67c] hover:text-[#f6e3b2] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e9c67c]";

  const stage = (large: boolean) => (
    <div
      onClick={onStageClick}
      className={`relative overflow-hidden bg-black ${
        large ? "h-full w-full" : "aspect-[4/3] w-full rounded-[1.25rem] sm:aspect-[16/10]"
      }`}
    >
      {/* Soft, blurred copy of the photo behind it fills the empty sides; it
          drifts more slowly than the photo, the far layer of the parallax. */}
      <AnimatePresence initial={false} custom={direction}>
        <motion.div
          key={`backdrop-${current.mediaId}`}
          aria-hidden="true"
          className="absolute inset-0 scale-125 bg-cover bg-center blur-2xl"
          style={{ backgroundImage: `url("${src}")` }}
          custom={direction}
          variants={backdropVariants}
          initial="enter"
          animate="center"
          exit="leave"
          transition={slideTransition}
        />
      </AnimatePresence>
      <AnimatePresence initial={false} custom={direction}>
        <motion.div
          key={current.mediaId}
          data-testid="archive-slide"
          data-media-id={current.mediaId}
          className={`absolute inset-0 flex items-center justify-center overflow-hidden ${
            many ? "cursor-pointer" : ""
          }`}
          drag={many ? "x" : false}
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.25}
          onDragStart={() => {
            dragged.current = true;
          }}
          onDragEnd={onDragEnd}
          custom={direction}
          variants={frameVariants}
          initial="enter"
          animate="center"
          exit="leave"
          transition={slideTransition}
        >
          <motion.img
            src={src}
            alt={alt}
            decoding="async"
            fetchPriority="high"
            draggable={false}
            custom={direction}
            variants={photoVariants}
            transition={slideTransition}
            className="max-h-full max-w-full select-none object-contain will-change-transform"
          />
        </motion.div>
      </AnimatePresence>

      {many && (
        <>
          <button type="button" onClick={goPrev} aria-label="Foto sebelumnya" className={`${arrow} left-3`}>
            ‹
          </button>
          <button type="button" onClick={goNext} aria-label="Foto berikutnya" className={`${arrow} right-3`}>
            ›
          </button>
        </>
      )}

      <div className="absolute inset-x-3 bottom-3 z-10 flex items-center justify-between gap-2">
        <span className="rounded-full bg-black/50 px-3 py-1.5 font-sans text-[0.65rem] tracking-[0.2em] text-white/85 backdrop-blur-md">
          {safeIndex + 1} / {count}
        </span>
        <div className="flex gap-2">
          {many && (
            <button
              type="button"
              onClick={() => setPlaying((value) => !value)}
              aria-pressed={playing}
              className={pill}
            >
              {playing ? "❚❚ Jeda" : "▶ Putar slide"}
            </button>
          )}
          <button
            type="button"
            onClick={() => setFullscreen((value) => !value)}
            className={pill}
          >
            {large ? "✕ Tutup" : "⛶ Layar penuh"}
          </button>
        </div>
      </div>

      {/* Autoplay progress. */}
      {playing && many && (
        <motion.div
          key={`progress-${safeIndex}`}
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 z-10 h-1 origin-left bg-[#e9c67c]"
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: reduce ? 0 : SLIDE_SECONDS, ease: "linear" }}
        />
      )}
    </div>
  );

  return (
    <section aria-label="Foto kenangan" className="space-y-5">
      <h2 className="sr-only">Foto Kenangan</h2>

      <div
        role="region"
        aria-roledescription="slideshow"
        aria-label="Slide foto kenangan"
        tabIndex={0}
        onKeyDown={onKeyDown}
        className="overflow-hidden rounded-[1.75rem] border border-[#e9c67c]/30 bg-gradient-to-b from-[#0b1226] to-[#050814] p-2 shadow-[0_40px_90px_-40px_rgba(233,198,124,0.45)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#e9c67c] sm:p-3"
      >
        {stage(false)}

        {(current.title || current.description || date) && (
          <div aria-live="polite" className="space-y-1.5 px-3 pb-2 pt-4 text-center sm:px-4">
            {current.title && <h3 className="font-display text-xl text-[#f6e3b2]">{current.title}</h3>}
            {current.description && (
              <p className="mx-auto max-w-2xl text-sm leading-relaxed text-white/75">{current.description}</p>
            )}
            {date && (
              <time dateTime={current.memoryDate ?? undefined} className="block text-xs text-white/55">
                {date}
              </time>
            )}
          </div>
        )}
      </div>

      {many && (
        <ol
          ref={stripRef}
          aria-label="Thumbnail foto"
          className="flex snap-x gap-2 overflow-x-auto px-1 pb-2 [scrollbar-width:thin]"
        >
          {photos.map((photo, i) => {
            const active = i === safeIndex;
            return (
              <li key={photo.mediaId} className="shrink-0 snap-center">
                <button
                  type="button"
                  onClick={() => goTo(i, i < safeIndex ? -1 : 1)}
                  aria-label={`Tampilkan foto ${i + 1}${photo.title ? `: ${photo.title}` : ""}`}
                  aria-current={active ? "true" : undefined}
                  className={`block h-16 w-20 overflow-hidden rounded-lg border-2 transition duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e9c67c] sm:h-20 sm:w-28 ${
                    active ? "border-[#e9c67c] opacity-100" : "border-transparent opacity-55 hover:opacity-90"
                  }`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={experienceMediaUrl(photo.mediaId)}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover"
                  />
                </button>
              </li>
            );
          })}
        </ol>
      )}

      {fullscreen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Foto layar penuh"
          className="fixed inset-0 z-[300] flex flex-col bg-black/95"
        >
          <div className="relative min-h-0 flex-1">{stage(true)}</div>
          {(current.title || date) && (
            <div className="px-6 py-4 text-center">
              {current.title && <p className="font-display text-lg text-[#f6e3b2]">{current.title}</p>}
              {date && <p className="text-xs text-white/55">{date}</p>}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
