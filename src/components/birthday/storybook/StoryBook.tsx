"use client";

import { motion } from "framer-motion";

/**
 * A closed storybook (age 3, "Once Upon a Little Star"). Used for the opening
 * cover, the letter and the memory album: when `opening` turns true the cover
 * swings open to the left, light spills from the pages and a little star rises
 * out of the book.
 *
 * Purely decorative (`aria-hidden`); the open button lives with the caller.
 */
export default function StoryBook({
  opening,
  reduce,
  size = "md",
  title,
  testId = "story-book",
}: {
  opening: boolean;
  reduce: boolean;
  /** "lg" for the opening cover, "md" for the letter and album. */
  size?: "md" | "lg";
  /** Optional title printed on the cover. */
  title?: string;
  testId?: string;
}) {
  const t = (seconds: number) => (reduce ? 0 : seconds);
  const box = size === "lg" ? "h-64 w-48 sm:h-80 sm:w-60" : "h-44 w-36 sm:h-52 sm:w-40";

  return (
    <div aria-hidden="true" data-testid={testId} className={`relative ${box}`} style={{ perspective: 1100 }}>
      {/* Light that spills out of the open pages. */}
      <motion.div
        className="pointer-events-none absolute left-1/2 top-1/2 h-[220%] w-[220%] -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{
          backgroundImage:
            "radial-gradient(circle, rgba(var(--vu-accent-pale-rgb),0.85) 0%, rgba(var(--vu-accent-rgb),0.28) 38%, rgba(var(--vu-accent-rgb),0) 68%)",
        }}
        initial={false}
        animate={opening ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.4 }}
        transition={{ duration: t(0.9), delay: t(0.35), ease: "easeOut" }}
      />

      {/* Pages (the inside of the book). */}
      <div className="absolute inset-0 rounded-r-lg rounded-l-sm border border-[color:var(--vu-accent)]/30 bg-[color:var(--vu-text)] shadow-[0_28px_55px_-22px_rgba(0,0,0,0.95)]">
        <div className="absolute inset-y-[6%] right-0 w-[5%] rounded-r-md bg-gradient-to-r from-black/0 to-black/15" />
        <svg viewBox="0 0 100 130" className="absolute inset-0 h-full w-full">
          {[30, 42, 54, 66, 78, 90, 102].map((y) => (
            <path key={y} d={`M16 ${y} H84`} style={{ stroke: "var(--vu-primary)" }} strokeOpacity="0.16" strokeWidth="1.4" />
          ))}
          <path
            d="M50 10 l3.6 7.6 8.2 1-6 5.7 1.5 8.1-7.3-4-7.3 4 1.5-8.1-6-5.7 8.2-1z"
            style={{ fill: "var(--vu-accent)" }}
            opacity="0.85"
          />
        </svg>
      </div>

      {/* The little star rising out of the opened book. */}
      <motion.svg
        viewBox="-12 -12 24 24"
        className="absolute left-1/2 top-1/3 h-10 w-10 -translate-x-1/2"
        initial={false}
        animate={
          opening
            ? { y: reduce ? -20 : [0, -60, -90], opacity: [0, 1, 1], scale: [0.4, 1.2, 1], rotate: reduce ? 0 : 72 }
            : { y: 0, opacity: 0, scale: 0.4, rotate: 0 }
        }
        transition={{ duration: t(1.1), delay: t(0.5), ease: "easeOut" }}
        style={{ filter: "drop-shadow(0 0 10px rgba(var(--vu-accent-rgb),0.95))" }}
      >
        <path d="M0 -11 L3.2 -3.5 L11 -3.4 L4.8 1.6 L7 9.6 L0 5 L-7 9.6 L-4.8 1.6 L-11 -3.4 L-3.2 -3.5 Z" style={{ fill: "var(--vu-accent-cream)" }} />
      </motion.svg>

      {/* Cover — swings open to the left. */}
      <motion.div
        className="absolute inset-0 origin-left"
        style={{ transformStyle: "preserve-3d" }}
        initial={false}
        animate={opening ? { rotateY: reduce ? -90 : -165 } : { rotateY: 0 }}
        transition={{ duration: t(0.95), ease: "easeInOut" }}
      >
        <div
          className="relative flex h-full w-full flex-col items-center justify-center gap-3 overflow-hidden rounded-r-lg rounded-l-sm border-2 border-[color:var(--vu-accent)]/60 bg-gradient-to-br from-[color:var(--vu-secondary)] via-[color:var(--vu-primary)] to-[color:var(--vu-box-end)] px-4 text-center shadow-[inset_8px_0_14px_-8px_rgba(0,0,0,0.8)]"
          style={{ backfaceVisibility: "hidden" }}
        >
          {/* Spine shadow and an inner gilt frame. */}
          <div className="absolute inset-y-0 left-0 w-[9%] bg-gradient-to-r from-black/45 to-black/0" />
          <div className="absolute inset-[7%] rounded-md border border-[color:var(--vu-accent)]/45" />
          <svg viewBox="-20 -20 40 40" className="relative h-12 w-12 sm:h-14 sm:w-14">
            <circle r="17" style={{ fill: "var(--vu-accent)" }} opacity="0.14" />
            <path d="M0 -14 L4 -4.5 L14 -4.3 L6.1 2 L9 12.2 L0 6.4 L-9 12.2 L-6.1 2 L-14 -4.3 L-4 -4.5 Z" style={{ fill: "var(--vu-accent)" }} />
          </svg>
          {title && (
            <span className="relative font-display text-[0.8rem] leading-tight text-[color:var(--vu-accent-soft)] sm:text-base">
              {title}
            </span>
          )}
          <svg viewBox="0 0 60 8" className="relative w-16">
            <path d="M0 4 H22 M38 4 H60" style={{ stroke: "var(--vu-accent)" }} strokeOpacity="0.7" strokeWidth="1" />
            <circle cx="30" cy="4" r="2.4" style={{ fill: "var(--vu-accent)" }} />
          </svg>
        </div>
      </motion.div>

      {/* Ribbon bookmark hanging below the book. */}
      <div className="absolute -bottom-4 right-[22%] h-8 w-3 bg-[color:var(--vu-accent-warm)]" style={{ clipPath: "polygon(0 0, 100% 0, 100% 100%, 50% 75%, 0 100%)" }} />
    </div>
  );
}
