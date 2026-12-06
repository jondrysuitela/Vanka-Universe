"use client";

import { useEffect, useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";

/**
 * Full-screen glitter burst used as the transition when a box/letter opens.
 *
 * WHY A SHARED COMPONENT: the gift box, the letter envelope and the memory box
 * all switch from "closed" to "revealed". Each used to cut or fade in place;
 * this gives all three the same screen-filling glitter transition instead of
 * three slightly different ones.
 *
 * DETERMINISTIC: every particle position/vector comes from a seeded PRNG, so
 * the server and the client render the same field (no hydration mismatch) and
 * the effect never looks randomly different between openings.
 *
 * Reduced motion: no particles and no flash — just a short gold wash, then gone.
 */

/** Small seeded PRNG (same idea as `CosmicBackdrop`). */
function mulberry32(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Spark {
  /** Starting angle, in radians, around the viewport centre. */
  angle: number;
  /** Distance the spark travels, in `vmax` units. */
  distance: number;
  /** Perpendicular jitter so the burst is a cloud, not a perfect ring. */
  drift: number;
  size: number;
  delay: number;
  duration: number;
  /** Gold or white — avoids a flat single-colour field. */
  tone: "gold" | "white" | "warm";
}

function buildSparks(seed: number, count: number): Spark[] {
  const random = mulberry32(seed);
  return Array.from({ length: count }, () => {
    const angle = random() * Math.PI * 2;
    return {
      angle,
      // sqrt keeps the density even across the disc instead of crowding the rim.
      distance: 28 + Math.sqrt(random()) * 78,
      drift: -14 + random() * 28,
      size: 1.5 + random() * 4.5,
      delay: random() * 0.35,
      duration: 1.1 + random() * 1.2,
      tone: random() < 0.55 ? "gold" : random() < 0.6 ? "warm" : "white",
    };
  });
}

const TONE_COLOR: Record<Spark["tone"], string> = {
  gold: "var(--vu-accent)",
  warm: "var(--vu-accent-pale)",
  white: "#f4f7ff",
};

/** Petal colours: blossom, pale blossom and young leaf. */
const PETAL_COLOR: Record<Spark["tone"], string> = {
  gold: "var(--vu-accent)",
  warm: "var(--vu-accent-pale)",
  white: "var(--vu-box-top)",
};

/** Five-point star outline used by the storybook theme's stars. */
const STAR_CLIP =
  "polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)";

export default function GlitterBurst({
  active,
  /** Matches the reveal animation of the caller (box ~1.5s, letter ~1.1s). */
  durationMs = 1600,
  seed = 0x56414e4b,
  count = 110,
  shape = "spark",
}: {
  active: boolean;
  durationMs?: number;
  seed?: number;
  count?: number;
  /**
   * "spark" (round glitter), "petal" (spinning flower petals, garden theme) or
   * "star" (small spinning stars, storybook theme) or "puff" (soft little
   * clouds drifting upward, sky theme).
   */
  shape?: "spark" | "petal" | "star" | "puff";
}) {
  const reduce = useReducedMotion();
  const sparks = useMemo(() => buildSparks(seed, count), [seed, count]);
  const seconds = durationMs / 1000;
  /**
   * Self-terminating.
   *
   * Callers flip `active` to true and never reset it (their `opening` state is
   * final), so this component must stop on its own. Without this the full-screen
   * layer stayed mounted — invisible, but still covering the page.
   */
  const [visible, setVisible] = useState(active);
  // Start/stop during render (React's "adjust state when a prop changes"
  // pattern) instead of inside the effect, which would cascade a render.
  const [wasActive, setWasActive] = useState(active);
  if (active !== wasActive) {
    setWasActive(active);
    setVisible(active);
  }

  useEffect(() => {
    if (!active) return;
    const timer = window.setTimeout(() => setVisible(false), durationMs);
    return () => window.clearTimeout(timer);
  }, [active, durationMs]);

  if (!visible) return null;

  return (
    <div
      // Above the scenes, below the emergency dialogs (z-200 in the app).
      className="pointer-events-none fixed inset-0 z-[160] overflow-hidden"
      aria-hidden="true"
    >
      {/* The layer fades out on its own while the layer is still mounted. */}
      <motion.div
        className="absolute inset-0"
        initial={{ opacity: 1 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0 }}
      >
          {/* Centre flash — the light the box opens into. */}
          <motion.div
            className="absolute left-1/2 top-1/2 h-[140vmax] w-[140vmax] -translate-x-1/2 -translate-y-1/2 rounded-full"
            style={{
              backgroundImage:
                "radial-gradient(circle, rgba(var(--vu-text-rgb),0.92) 0%, rgba(var(--vu-accent-rgb),0.42) 26%, rgba(var(--vu-accent-rgb),0.10) 52%, rgba(var(--vu-accent-rgb),0) 72%)",
            }}
            initial={{ opacity: 0, scale: 0.15 }}
            animate={
              reduce
                ? { opacity: [0, 0.5, 0.15], scale: 1 }
                : { opacity: [0, 0.85, 0.22], scale: [0.15, 1.05, 1.35] }
            }
            transition={{ duration: reduce ? 0.6 : 1.15, ease: "easeOut" }}
          />

          {/* Spark field, spreading out to the screen edges and fading. */}
          {!reduce &&
            sparks.map((spark, index) => {
              const x = Math.cos(spark.angle) * spark.distance;
              const y = Math.sin(spark.angle) * spark.distance;
              if (shape === "petal") {
                // Derived from the drift (not a new PRNG draw), so adding petals
                // never changes the spark field of the other themes.
                const spin = spark.drift * 16;
                const width = spark.size * 2.2;
                const height = spark.size * 3.4;
                return (
                  <motion.span
                    key={index}
                    data-testid="burst-petal"
                    className="absolute left-1/2 top-1/2"
                    style={{
                      width,
                      height,
                      marginLeft: -width / 2,
                      marginTop: -height / 2,
                      borderRadius: "80% 0 80% 0",
                      backgroundColor: PETAL_COLOR[spark.tone],
                      opacity: 0.9,
                    }}
                    initial={{ x: 0, y: 0, opacity: 0, scale: 0.4, rotate: 0 }}
                    animate={{
                      x: [`0vmax`, `${x * 0.35}vmax`, `${x}vmax`, `${x + spark.drift}vmax`],
                      // Petals drift down a little as they fly out.
                      y: [`0vmax`, `${y * 0.35}vmax`, `${y + 6}vmax`, `${y + spark.drift + 14}vmax`],
                      opacity: [0, 1, 0.9, 0],
                      scale: [0.4, 1.1, 1, 0.7],
                      rotate: [0, spin * 0.4, spin, spin * 1.3],
                    }}
                    transition={{
                      duration: Math.min(spark.duration * 1.2, seconds),
                      delay: spark.delay,
                      ease: "easeOut",
                      times: [0, 0.25, 0.65, 1],
                    }}
                  />
                );
              }
              if (shape === "puff") {
                // Soft cloud puffs that float up a little as they spread.
                const puffSize = spark.size * 7;
                return (
                  <motion.span
                    key={index}
                    data-testid="burst-puff"
                    className="absolute left-1/2 top-1/2 rounded-full"
                    style={{
                      width: puffSize,
                      height: puffSize * 0.7,
                      marginLeft: -puffSize / 2,
                      marginTop: -puffSize * 0.35,
                      backgroundImage:
                        "radial-gradient(ellipse at 45% 40%, rgba(var(--vu-text-rgb),0.95) 0%, rgba(var(--vu-text-rgb),0.6) 45%, rgba(var(--vu-text-rgb),0) 72%)",
                    }}
                    initial={{ x: 0, y: 0, opacity: 0, scale: 0.3 }}
                    animate={{
                      x: [`0vmax`, `${x * 0.35}vmax`, `${x}vmax`, `${x + spark.drift}vmax`],
                      y: [`0vmax`, `${y * 0.35 - 4}vmax`, `${y - 8}vmax`, `${y + spark.drift - 14}vmax`],
                      opacity: [0, 0.95, 0.8, 0],
                      scale: [0.3, 1.1, 1.3, 1.5],
                    }}
                    transition={{
                      duration: Math.min(spark.duration * 1.2, seconds),
                      delay: spark.delay,
                      ease: "easeOut",
                      times: [0, 0.25, 0.65, 1],
                    }}
                  />
                );
              }
              if (shape === "star") {
                // Like the petals, the spin comes from the drift, so the spark
                // field of the other themes is unchanged.
                const spin = spark.drift * 12;
                const starSize = spark.size * 3;
                return (
                  <motion.span
                    key={index}
                    data-testid="burst-star"
                    className="absolute left-1/2 top-1/2"
                    style={{
                      width: starSize,
                      height: starSize,
                      marginLeft: -starSize / 2,
                      marginTop: -starSize / 2,
                      clipPath: STAR_CLIP,
                      backgroundColor: TONE_COLOR[spark.tone],
                    }}
                    initial={{ x: 0, y: 0, opacity: 0, scale: 0.4, rotate: 0 }}
                    animate={{
                      x: [`0vmax`, `${x * 0.35}vmax`, `${x}vmax`, `${x + spark.drift}vmax`],
                      y: [`0vmax`, `${y * 0.35}vmax`, `${y}vmax`, `${y + spark.drift}vmax`],
                      opacity: [0, 1, 0.9, 0],
                      scale: [0.4, 1.2, 1, 0.3],
                      rotate: [0, spin * 0.5, spin, spin * 1.4],
                    }}
                    transition={{
                      duration: Math.min(spark.duration * 1.1, seconds),
                      delay: spark.delay,
                      ease: "easeOut",
                      times: [0, 0.25, 0.65, 1],
                    }}
                  />
                );
              }
              return (
                <motion.span
                  key={index}
                  className="absolute left-1/2 top-1/2 rounded-full"
                  style={{
                    width: spark.size,
                    height: spark.size,
                    marginLeft: -spark.size / 2,
                    marginTop: -spark.size / 2,
                    backgroundColor: TONE_COLOR[spark.tone],
                    boxShadow: `0 0 ${spark.size * 3}px ${TONE_COLOR[spark.tone]}`,
                  }}
                  initial={{ x: 0, y: 0, opacity: 0, scale: 0.4 }}
                  animate={{
                    x: [`0vmax`, `${x * 0.35}vmax`, `${x}vmax`, `${x + spark.drift}vmax`],
                    y: [`0vmax`, `${y * 0.35}vmax`, `${y}vmax`, `${y + spark.drift}vmax`],
                    opacity: [0, 1, 0.85, 0],
                    scale: [0.4, 1.1, 0.9, 0.2],
                  }}
                  transition={{
                    duration: Math.min(spark.duration, seconds),
                    delay: spark.delay,
                    ease: "easeOut",
                    times: [0, 0.25, 0.65, 1],
                  }}
                />
              );
            })}

          {/* Final warm wash so the transition never ends on a hard cut. */}
          <motion.div
            className="absolute inset-0"
            style={{
              background:
                "radial-gradient(circle at 50% 50%, rgba(var(--vu-text-rgb),0.30) 0%, rgba(var(--vu-primary-rgb),0) 65%)",
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: reduce ? [0, 0.25, 0] : [0, 0.55, 0] }}
            transition={{ duration: seconds, ease: "easeInOut" }}
          />
      </motion.div>
    </div>
  );
}
