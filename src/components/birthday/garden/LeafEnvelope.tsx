"use client";

import { motion } from "framer-motion";

/**
 * Garden "envelope" (age 2): a big rolled-up leaf tied with a small blossom.
 * When the letter opens, the blossom falls away and the leaf unfurls; the
 * letter itself is then shown on a leaf-shaped card by `LetterScene`.
 *
 * Purely decorative (`aria-hidden`); the open button lives in `LetterScene`.
 */
export default function LeafEnvelope({ opening, reduce }: { opening: boolean; reduce: boolean }) {
  const t = (seconds: number) => (reduce ? 0 : seconds);

  return (
    <div aria-hidden="true" data-testid="garden-leaf" className="relative h-44 w-72 sm:h-52 sm:w-80">
      <motion.svg
        viewBox="0 0 320 200"
        className="absolute inset-0 h-full w-full"
        style={{ transformOrigin: "40px 100px" }}
        initial={false}
        animate={
          opening
            ? { scaleX: 1, rotate: 0, skewY: 0 }
            : { scaleX: 0.38, rotate: -18, skewY: -6 }
        }
        transition={{ duration: t(0.9), ease: "easeOut" }}
      >
        <defs>
          <linearGradient id="leaf-fill" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" style={{ stopColor: "var(--vu-box-top)" }} />
            <stop offset="1" style={{ stopColor: "var(--vu-secondary)" }} />
          </linearGradient>
        </defs>
        {/* Leaf blade */}
        <path
          d="M30 100 C 90 18, 230 10, 300 100 C 230 190, 90 182, 30 100 Z"
          fill="url(#leaf-fill)"
          style={{ stroke: "var(--vu-accent-pale)" }}
          strokeOpacity="0.35"
          strokeWidth="2"
        />
        {/* Midrib and veins */}
        <path
          d="M30 100 L 300 100"
          style={{ stroke: "var(--vu-accent-cream)" }}
          strokeOpacity="0.55"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
        {[80, 130, 180, 230].map((x) => (
          <g key={x} style={{ stroke: "var(--vu-accent-cream)" }} strokeOpacity="0.35" strokeWidth="1.5" fill="none">
            <path d={`M${x} 100 Q ${x + 20} 78 ${x + 34} 62`} />
            <path d={`M${x} 100 Q ${x + 20} 122 ${x + 34} 138`} />
          </g>
        ))}
        {/* Stem */}
        <path d="M30 100 Q 14 104 6 116" style={{ stroke: "var(--vu-box-top)" }} strokeWidth="4" strokeLinecap="round" fill="none" />
      </motion.svg>

      {/* Blossom clasp — drops away as the leaf opens. */}
      <motion.div
        className="absolute left-[38%] top-1/2 h-10 w-10 -translate-x-1/2 -translate-y-1/2"
        initial={false}
        animate={opening ? { y: 60, rotate: 90, opacity: 0 } : { y: 0, rotate: 0, opacity: 1 }}
        transition={{ duration: t(0.6), ease: "easeIn" }}
      >
        <svg viewBox="-20 -20 40 40" className="h-full w-full">
          {[0, 72, 144, 216, 288].map((angle) => (
            <ellipse
              key={angle}
              cx="0"
              cy="-9"
              rx="6"
              ry="10"
              transform={`rotate(${angle})`}
              style={{ fill: "var(--vu-accent)" }}
            />
          ))}
          <circle r="5" style={{ fill: "var(--vu-accent-cream)" }} />
        </svg>
      </motion.div>
    </div>
  );
}
