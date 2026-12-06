"use client";

import { useId } from "react";
import { motion, useReducedMotion } from "framer-motion";

/**
 * Ambient layer of the storybook theme (age 3, "Once Upon a Little Star").
 *
 * A fairy-tale night sky: a crescent moon, paper stars hanging on threads that
 * sway gently, small twinkling stars and, now and then, a little star gliding
 * across the sky like it moves from one page to the next.
 *
 * Everything is placed by index arithmetic (no randomness), so the server and
 * the client render the same layer. Under reduced motion the moon, the hanging
 * stars and the twinkles stay, without movement.
 */

/** Five-point star path centred on 0,0 with radius 1 (scaled by the caller). */
export const STAR_PATH =
  "M0 -1 L0.29 -0.32 L1 -0.31 L0.44 0.15 L0.64 0.88 L0 0.47 L-0.64 0.88 L-0.44 0.15 L-1 -0.31 L-0.29 -0.32 Z";

const HANGING = [
  { left: 7, thread: 14, size: 22, delay: 0 },
  { left: 19, thread: 26, size: 16, delay: 0.8 },
  { left: 33, thread: 9, size: 18, delay: 1.6 },
  { left: 68, thread: 20, size: 15, delay: 0.4 },
  { left: 81, thread: 11, size: 24, delay: 1.2 },
  { left: 93, thread: 24, size: 17, delay: 2 },
];

const TWINKLES = Array.from({ length: 34 }, (_, index) => ({
  left: (index * 31 + 7) % 100,
  top: 8 + ((index * 47 + 11) % 84),
  size: index % 7 === 0 ? 3 : index % 3 === 0 ? 2.5 : 1.5,
  duration: 2.4 + (index % 5) * 0.7,
  delay: (index % 9) * 0.45,
}));

const GLIDERS = [
  { top: 18, duration: 9, delay: 2 },
  { top: 42, duration: 11, delay: 9 },
  { top: 28, duration: 10, delay: 17 },
];

export default function StoryAmbient() {
  const reduce = useReducedMotion();
  const moonMask = `story-moon-${useId().replace(/:/g, "")}`;

  return (
    <div
      aria-hidden="true"
      data-testid="story-ambient"
      className="pointer-events-none fixed inset-0 z-[1] overflow-hidden"
    >
      {/* Moonlight from the upper right. */}
      <div
        className="absolute -right-[18%] -top-[28%] h-[80vmax] w-[80vmax] rounded-full"
        style={{
          background:
            "radial-gradient(circle, rgba(var(--vu-accent-rgb),0.16) 0%, rgba(var(--vu-accent-rgb),0.05) 36%, transparent 64%)",
        }}
      />

      {/* Crescent moon. */}
      <svg
        viewBox="0 0 100 100"
        className="absolute right-[9%] top-[9%] h-16 w-16 overflow-visible sm:h-24 sm:w-24"
        style={{ filter: "drop-shadow(0 0 14px rgba(var(--vu-accent-rgb),0.7))" }}
      >
        <defs>
          <mask id={moonMask}>
            <rect width="100" height="100" fill="#fff" />
            <circle cx="64" cy="40" r="34" fill="#000" />
          </mask>
        </defs>
        <circle
          cx="48"
          cy="52"
          r="38"
          mask={`url(#${moonMask})`}
          style={{ fill: "var(--vu-accent-cream)" }}
        />
      </svg>

      {/* Paper stars hanging on threads from the top of the page. */}
      {HANGING.map((star, index) => (
        <motion.div
          key={star.left}
          data-testid="story-hanging-star"
          className="absolute top-0 flex origin-top flex-col items-center"
          style={{ left: `${star.left}%` }}
          animate={reduce ? undefined : { rotate: [-5, 5, -5] }}
          transition={{ duration: 5 + (index % 3), delay: star.delay, repeat: Infinity, ease: "easeInOut" }}
        >
          <span className="w-px bg-[color:var(--vu-accent)]/45" style={{ height: `${star.thread}vh` }} />
          <svg viewBox="-1.1 -1.1 2.2 2.2" width={star.size} height={star.size} className="-mt-0.5">
            <path
              d={STAR_PATH}
              style={{
                fill: index % 2 ? "var(--vu-accent-pale)" : "var(--vu-accent)",
                filter: "drop-shadow(0 0 0.25px rgba(var(--vu-accent-rgb),0.9))",
              }}
            />
          </svg>
        </motion.div>
      ))}

      {TWINKLES.map((twinkle, index) => (
        <motion.span
          key={`twinkle-${index}`}
          className="absolute rounded-full"
          style={{
            left: `${twinkle.left}%`,
            top: `${twinkle.top}%`,
            width: twinkle.size,
            height: twinkle.size,
            backgroundColor: "var(--vu-accent-cream)",
            boxShadow: `0 0 ${twinkle.size * 3}px var(--vu-accent-cream)`,
            opacity: 0.6,
          }}
          animate={reduce ? undefined : { opacity: [0.15, 0.9, 0.15], scale: [0.8, 1.25, 0.8] }}
          transition={{ duration: twinkle.duration, delay: twinkle.delay, repeat: Infinity, ease: "easeInOut" }}
        />
      ))}

      {!reduce &&
        GLIDERS.map((glider, index) => (
          <motion.div
            key={`glider-${index}`}
            data-testid="story-glider"
            className="absolute -left-[10%]"
            style={{ top: `${glider.top}%` }}
            animate={{ x: ["0vw", "120vw"], y: [0, -40, 10], opacity: [0, 1, 1, 0] }}
            transition={{
              duration: glider.duration,
              delay: glider.delay,
              repeat: Infinity,
              repeatDelay: 14,
              ease: "easeInOut",
              times: [0, 0.15, 0.85, 1],
            }}
          >
            <div className="relative flex items-center">
              <span className="h-px w-20 bg-gradient-to-r from-transparent to-[color:var(--vu-accent-cream)]/80" />
              <svg viewBox="-1.1 -1.1 2.2 2.2" className="h-4 w-4" style={{ filter: "drop-shadow(0 0 6px rgba(var(--vu-accent-rgb),0.95))" }}>
                <path d={STAR_PATH} style={{ fill: "var(--vu-accent-cream)" }} />
              </svg>
            </div>
          </motion.div>
        ))}
    </div>
  );
}
