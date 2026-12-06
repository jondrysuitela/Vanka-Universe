"use client";

import type { CSSProperties } from "react";
import { useReducedMotion } from "framer-motion";

/**
 * Ambient celebration of the cosmic theme: small fireworks and drifting gold
 * glitter behind the experience.
 *
 * PERFORMANCE: every particle runs on CSS keyframes (`vu-firework`, `vu-pulse`,
 * `vu-float` in globals.css) — transform/opacity only, on the compositor. The
 * glow is a radial gradient inside each particle instead of an animated
 * box-shadow, which repainted every frame.
 */

const FIREWORKS = [
  { x: 13, y: 30, delay: 0, color: "#f6d77a" },
  { x: 86, y: 34, delay: 1.7, color: "#c4a7ff" },
  { x: 74, y: 76, delay: 3.4, color: "#f3a6d2" },
  { x: 45, y: 18, delay: 5.1, color: "#a9c8ff" },
  { x: 28, y: 72, delay: 6.8, color: "#b6f5cd" },
] as const;

/** Sparks per firework. */
const FIREWORK_SPARKS = 12;
/** One firework cycle: ~1.2s burst, then a pause (see `vu-firework`). */
const FIREWORK_CYCLE_S = 7;

const COLORS = ["var(--vu-accent-glow)", "var(--vu-accent)", "var(--vu-accent-cream)"] as const;

/** Number of drifting gold glitter particles. */
export const GOLD_GLITTER_COUNT = 24;

type ParticleStyle = CSSProperties & Record<`--${string}`, string | number>;

/** A soft dot: solid core fading out, so it glows without a box-shadow. */
const glowDot = (color: string) => `radial-gradient(circle, ${color} 0%, ${color} 28%, transparent 70%)`;

export default function BirthdayAmbientEffects() {
  const reduce = useReducedMotion();

  if (reduce) return null;

  return (
    <div
      aria-hidden="true"
      data-testid="birthday-ambient-celebration"
      className="pointer-events-none fixed inset-0 z-[1] overflow-hidden"
    >
      {FIREWORKS.map((firework) => (
        <div
          key={`${firework.x}-${firework.y}`}
          className="absolute h-0 w-0"
          style={{ left: `${firework.x}%`, top: `${firework.y}%` }}
        >
          <span
            className="vu-anim absolute -left-3 -top-3 h-6 w-6 rounded-full"
            style={{
              backgroundImage: glowDot(firework.color),
              animation: `vu-firework ${FIREWORK_CYCLE_S}s ease-out ${firework.delay}s infinite both`,
            }}
          />
          {Array.from({ length: FIREWORK_SPARKS }, (_, index) => {
            const angle = (index / FIREWORK_SPARKS) * Math.PI * 2;
            const distance = 34 + ((index * 23) % 58);
            const style: ParticleStyle = {
              "--fx": `${(Math.cos(angle) * distance).toFixed(1)}px`,
              "--fy": `${(Math.sin(angle) * distance).toFixed(1)}px`,
              backgroundImage: glowDot(firework.color),
              animation: `vu-firework ${FIREWORK_CYCLE_S}s ease-out ${firework.delay}s infinite both`,
            };
            return <span key={index} className="vu-anim absolute -left-1.5 -top-1.5 h-3 w-3 rounded-full" style={style} />;
          })}
        </div>
      ))}
      {Array.from({ length: GOLD_GLITTER_COUNT }, (_, index) => {
        const size = index % 7 === 0 ? 3 : index % 3 === 0 ? 2 : 1.5;
        const color = COLORS[index % COLORS.length];
        const glow = size * 3;
        const style: ParticleStyle = {
          "--fx": `${index % 2 === 0 ? 5 : -5}px`,
          "--fy": `${index % 2 === 0 ? -18 : 18}px`,
          "--s-lo": 0.5,
          "--s-hi": 1.4,
          "--o-hi": 0.95,
          left: `${(index * 47 + 9) % 100}%`,
          top: `${(index * 67 + 11) % 100}%`,
          width: glow,
          height: glow,
          backgroundImage: glowDot(color),
          animation: `vu-float ${(2.4 + (index % 5) * 0.55).toFixed(2)}s ease-in-out ${((index % 9) * 0.3).toFixed(1)}s infinite both`,
        };
        return (
          <span
            key={`gold-glitter-${index}`}
            data-testid="birthday-gold-glitter"
            className="vu-anim absolute rounded-full"
            style={style}
          />
        );
      })}
    </div>
  );
}
