"use client";

import { motion } from "framer-motion";

/** Petal angles of the opened flower; folded petals start near upright. */
const PETALS = [-75, -45, -15, 15, 45, 75];

/**
 * Garden "memory box" (age 2): a closed flower bud on its stem. When the
 * visitor opens it the petals fold out into a full bloom with a soft light,
 * and `MemoryBox` then shows the gallery.
 *
 * Purely decorative (`aria-hidden`); the open button lives in `MemoryBox`.
 */
export default function FlowerBud({ opening, reduce }: { opening: boolean; reduce: boolean }) {
  const t = (seconds: number) => (reduce ? 0 : seconds);

  return (
    <div aria-hidden="true" data-testid="garden-bud" className="relative h-52 w-56 sm:h-60 sm:w-64">
      <svg viewBox="0 0 240 240" className="absolute inset-0 h-full w-full overflow-visible">
        <defs>
          <radialGradient id="bud-glow" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" style={{ stopColor: "var(--vu-accent-cream)", stopOpacity: 0.9 }} />
            <stop offset="1" style={{ stopColor: "var(--vu-accent-cream)", stopOpacity: 0 }} />
          </radialGradient>
        </defs>

        <motion.circle
          cx="120"
          cy="96"
          r="120"
          fill="url(#bud-glow)"
          style={{ transformOrigin: "120px 96px" }}
          initial={false}
          animate={opening ? { opacity: 0.9, scale: 1.1 } : { opacity: 0, scale: 0.4 }}
          transition={{ duration: t(0.9), delay: t(0.3), ease: "easeOut" }}
        />

        {/* Stem and leaves */}
        <path d="M120 236 C 126 196, 112 160, 120 120" style={{ stroke: "var(--vu-box-top)" }} strokeWidth="6" strokeLinecap="round" fill="none" />
        <path d="M120 196 C 98 178, 76 184, 66 200 C 86 208, 106 206, 120 196 Z" style={{ fill: "var(--vu-box-top)" }} />
        <path d="M121 168 C 144 150, 166 156, 176 172 C 156 182, 134 180, 121 168 Z" style={{ fill: "var(--vu-box-top)" }} />

        {/* Petals: folded into a bud, then opening outward from the base. */}
        <g transform="translate(120 120)">
          {PETALS.map((angle, index) => (
            <motion.ellipse
              key={angle}
              cx="0"
              cy="-34"
              rx="16"
              ry="34"
              style={{
                fill: index % 2 === 0 ? "var(--vu-accent)" : "var(--vu-accent-pale)",
                stroke: "var(--vu-accent-deep)",
                strokeOpacity: 0.35,
                strokeWidth: 1,
                transformOrigin: "0px 0px",
              }}
              initial={false}
              animate={
                opening
                  ? { rotate: angle * 1.6, scaleY: 1, opacity: 1 }
                  : { rotate: angle * 0.18, scaleY: 0.9, opacity: 1 }
              }
              transition={{ duration: t(0.9), delay: t(index * 0.05), ease: "easeOut" }}
            />
          ))}
          {/* Sepal holding the bud. */}
          <path d="M-18 4 Q 0 -12 18 4 Q 0 14 -18 4 Z" style={{ fill: "var(--vu-box-top)" }} />
          <motion.circle
            r="11"
            style={{ fill: "var(--vu-accent-cream)" }}
            initial={false}
            animate={opening ? { scale: 1, opacity: 1 } : { scale: 0, opacity: 0 }}
            transition={{ duration: t(0.4), delay: t(0.6), ease: "backOut" }}
          />
        </g>
      </svg>
    </div>
  );
}
