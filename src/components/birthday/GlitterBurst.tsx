"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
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

/**
 * Upper bound on particles per burst. Above this the field looks the same but
 * phones start dropping frames; callers may still ask for more.
 */
const MAX_PARTICLES = 64;

type Shape = "spark" | "petal" | "star" | "puff";

/** Inline style with CSS custom properties (read by the `vu-burst` keyframes). */
type ParticleStyle = CSSProperties & Record<`--${string}`, string | number>;

const vmax = (value: number) => `${value.toFixed(2)}vmax`;
const deg = (value: number) => `${value.toFixed(1)}deg`;

/**
 * One particle, animated by the CSS `vu-burst` keyframes (compositor-only
 * transform/opacity) instead of a per-particle framer-motion animation.
 */
function BurstParticle({ spark, shape, seconds }: { spark: Spark; shape: Shape; seconds: number }) {
  const x = Math.cos(spark.angle) * spark.distance;
  const y = Math.sin(spark.angle) * spark.distance;
  const timing = (factor: number) =>
    `vu-burst ${Math.min(spark.duration * factor, seconds).toFixed(2)}s ease-out ${spark.delay.toFixed(2)}s both`;
  const path = { "--x1": vmax(x * 0.35), "--x2": vmax(x), "--x3": vmax(x + spark.drift) };

  if (shape === "petal") {
    // Derived from the drift (not a new PRNG draw), so adding petals never
    // changes the spark field of the other themes.
    const spin = spark.drift * 16;
    const width = spark.size * 2.2;
    const height = spark.size * 3.4;
    const style: ParticleStyle = {
      ...path,
      // Petals drift down a little as they fly out.
      "--y1": vmax(y * 0.35),
      "--y2": vmax(y + 6),
      "--y3": vmax(y + spark.drift + 14),
      "--s1": 1.1,
      "--s3": 0.7,
      "--r1": deg(spin * 0.4),
      "--r2": deg(spin),
      "--r3": deg(spin * 1.3),
      width,
      height,
      marginLeft: -width / 2,
      marginTop: -height / 2,
      borderRadius: "80% 0 80% 0",
      backgroundColor: PETAL_COLOR[spark.tone],
      animation: timing(1.2),
    };
    return <span data-testid="burst-petal" className="vu-anim absolute left-1/2 top-1/2" style={style} />;
  }

  if (shape === "puff") {
    // Soft cloud puffs that float up a little as they spread.
    const puffSize = spark.size * 7;
    const style: ParticleStyle = {
      ...path,
      "--y1": vmax(y * 0.35 - 4),
      "--y2": vmax(y - 8),
      "--y3": vmax(y + spark.drift - 14),
      "--s0": 0.3,
      "--s2": 1.3,
      "--s3": 1.5,
      "--o2": 0.8,
      width: puffSize,
      height: puffSize * 0.7,
      marginLeft: -puffSize / 2,
      marginTop: -puffSize * 0.35,
      backgroundImage:
        "radial-gradient(ellipse at 45% 40%, rgba(var(--vu-text-rgb),0.95) 0%, rgba(var(--vu-text-rgb),0.6) 45%, rgba(var(--vu-text-rgb),0) 72%)",
      animation: timing(1.2),
    };
    return (
      <span data-testid="burst-puff" className="vu-anim absolute left-1/2 top-1/2 rounded-full" style={style} />
    );
  }

  const straight = { "--y1": vmax(y * 0.35), "--y2": vmax(y), "--y3": vmax(y + spark.drift) };

  if (shape === "star") {
    // Like the petals, the spin comes from the drift, so the spark field of
    // the other themes is unchanged.
    const spin = spark.drift * 12;
    const starSize = spark.size * 3;
    const style: ParticleStyle = {
      ...path,
      ...straight,
      "--s1": 1.2,
      "--r1": deg(spin * 0.5),
      "--r2": deg(spin),
      "--r3": deg(spin * 1.4),
      width: starSize,
      height: starSize,
      marginLeft: -starSize / 2,
      marginTop: -starSize / 2,
      clipPath: STAR_CLIP,
      backgroundColor: TONE_COLOR[spark.tone],
      animation: timing(1.1),
    };
    return <span data-testid="burst-star" className="vu-anim absolute left-1/2 top-1/2" style={style} />;
  }

  // Round glitter. The glow is a radial gradient inside the particle itself:
  // an animated box-shadow repaints every frame, a gradient does not.
  const glow = spark.size * 2.4;
  const color = TONE_COLOR[spark.tone];
  const style: ParticleStyle = {
    ...path,
    ...straight,
    "--s2": 0.9,
    "--s3": 0.2,
    "--o2": 0.85,
    width: glow,
    height: glow,
    marginLeft: -glow / 2,
    marginTop: -glow / 2,
    backgroundImage: `radial-gradient(circle, ${color} 0%, ${color} 26%, transparent 68%)`,
    animation: timing(1),
  };
  return <span className="vu-anim absolute left-1/2 top-1/2 rounded-full" style={style} />;
}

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
  shape?: Shape;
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

          {/* Particle field, spreading out to the screen edges and fading. */}
          {!reduce &&
            sparks.slice(0, Math.min(count, MAX_PARTICLES)).map((spark, index) => (
              <BurstParticle key={index} spark={spark} shape={shape} seconds={seconds} />
            ))}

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
