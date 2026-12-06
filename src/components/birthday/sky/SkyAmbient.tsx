"use client";

import type { CSSProperties } from "react";
import { useReducedMotion } from "framer-motion";

import Cloud from "./Cloud";

/**
 * Ambient layer of the sky theme (age 4, "The Sky Is My Playground").
 *
 * A bright, playful sky: a warm sun glow, cotton clouds drifting slowly across
 * at three depths (far ones smaller, fainter and slower), clouds bobbing gently,
 * and a few small birds gliding past.
 *
 * Everything is placed by index arithmetic (no randomness), so the server and
 * the client render the same layer. Under reduced motion the sun and the clouds
 * stay where they are.
 *
 * PERFORMANCE: clouds and birds move with CSS keyframes (`vu-drift`,
 * `vu-glide` in globals.css), transform only, on the compositor.
 */

type ParticleStyle = CSSProperties & Record<`--${string}`, string | number>;

const CLOUDS = [
  { top: 8, width: 26, depth: 0, start: 4 },
  { top: 22, width: 16, depth: 2, start: 58 },
  { top: 36, width: 20, depth: 1, start: 30 },
  { top: 54, width: 14, depth: 2, start: 78 },
  { top: 66, width: 24, depth: 0, start: 46 },
  { top: 14, width: 12, depth: 2, start: 88 },
  { top: 80, width: 18, depth: 1, start: 12 },
];

/** Per depth: opacity, drift distance (vw) and drift duration (s). */
const DEPTH = [
  { opacity: 0.32, drift: 14, duration: 46 },
  { opacity: 0.22, drift: 10, duration: 60 },
  { opacity: 0.14, drift: 6, duration: 80 },
];

const BIRDS = [
  { top: 18, duration: 22, delay: 3 },
  { top: 30, duration: 26, delay: 14 },
];

export default function SkyAmbient() {
  const reduce = useReducedMotion();

  return (
    <div
      aria-hidden="true"
      data-testid="sky-ambient"
      className="pointer-events-none fixed inset-0 z-[1] overflow-hidden"
    >
      {/* Sun glow from the upper left. */}
      <div
        className="absolute -left-[12%] -top-[22%] h-[75vmax] w-[75vmax] rounded-full"
        style={{
          background:
            "radial-gradient(circle, rgba(var(--vu-text-rgb),0.22) 0%, rgba(var(--vu-accent-rgb),0.10) 30%, transparent 62%)",
        }}
      />

      {CLOUDS.map((cloud, index) => {
        const depth = DEPTH[cloud.depth];
        const style: ParticleStyle = {
          "--dx": `${depth.drift}vw`,
          "--dy": `${index % 2 ? -10 : 10}px`,
          top: `${cloud.top}%`,
          left: `${cloud.start}%`,
          width: `${cloud.width}vw`,
          opacity: depth.opacity,
          animation: reduce ? undefined : `vu-drift ${depth.duration}s ease-in-out ${index * 1.5}s infinite`,
        };
        return (
          <div key={`${cloud.top}-${cloud.start}`} data-testid="sky-cloud" className="vu-anim absolute" style={style}>
            <Cloud className="h-auto w-full" />
          </div>
        );
      })}

      {!reduce &&
        BIRDS.map((bird, index) => {
          // The crossing fills 40% of the cycle (see `vu-glide`); the rest is the pause.
          const style: ParticleStyle = {
            "--gy": "-24px",
            top: `${bird.top}%`,
            animation: `vu-glide ${(bird.duration / 0.4).toFixed(1)}s linear ${bird.delay}s infinite both`,
          };
          return (
            <svg key={`bird-${index}`} viewBox="0 0 40 16" className="vu-anim absolute -left-[6%] h-3 w-8" style={style}>
              <path
                d="M2 10 Q 10 2 20 9 Q 30 2 38 10"
                fill="none"
                style={{ stroke: "var(--vu-text)" }}
                strokeOpacity="0.6"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          );
        })}
    </div>
  );
}
