"use client";

import type { CSSProperties } from "react";
import { useReducedMotion } from "framer-motion";

/**
 * Ambient layer of the garden theme (age 2, "Little Garden of Wonders").
 *
 * Replaces the night-sky fireworks/glitter of the cosmic theme with a soft
 * meadow: warm morning light, a grass line along the bottom with small
 * flowers, pollen drifting up and petals drifting down.
 *
 * Everything is placed by index arithmetic (no randomness), so the server and
 * the client render the same layer. Under reduced motion only the static
 * light, grass and flowers remain.
 *
 * PERFORMANCE: pollen and petals run on CSS keyframes (`vu-float`, `vu-fall`
 * in globals.css), transform/opacity only, and glow through a gradient rather
 * than an animated box-shadow.
 */

type ParticleStyle = CSSProperties & Record<`--${string}`, string | number>;

const POLLEN = Array.from({ length: 16 }, (_, index) => ({
  left: (index * 37 + 5) % 100,
  top: 30 + ((index * 53 + 17) % 70),
  size: index % 6 === 0 ? 4 : index % 3 === 0 ? 3 : 2,
  rise: 40 + ((index * 29) % 60),
  sway: index % 2 === 0 ? 10 : -10,
  duration: 7 + (index % 5) * 1.6,
  delay: (index % 10) * 0.7,
}));

const PETALS = Array.from({ length: 9 }, (_, index) => ({
  left: (index * 23 + 3) % 100,
  size: 7 + (index % 4) * 3,
  drift: index % 2 === 0 ? 18 : -14,
  spin: index % 2 === 0 ? 260 : -220,
  duration: 11 + (index % 5) * 2.2,
  delay: index * 1.3,
  pale: index % 3 === 0,
}));

/** Grass blades: x position, height and lean, by index. */
const BLADES = Array.from({ length: 64 }, (_, index) => ({
  x: index * 16 + (index % 3) * 4,
  height: 34 + ((index * 41) % 46),
  lean: ((index * 7) % 13) - 6,
}));

const FLOWERS = [
  { x: 70, y: 74, r: 7 },
  { x: 236, y: 82, r: 5 },
  { x: 390, y: 70, r: 8 },
  { x: 548, y: 84, r: 5 },
  { x: 702, y: 72, r: 7 },
  { x: 860, y: 80, r: 6 },
  { x: 968, y: 70, r: 8 },
];

export default function GardenAmbient() {
  const reduce = useReducedMotion();

  return (
    <div
      aria-hidden="true"
      data-testid="garden-ambient"
      className="pointer-events-none fixed inset-0 z-[1] overflow-hidden"
    >
      {/* Morning light from the upper left. */}
      <div
        className="absolute -left-[15%] -top-[25%] h-[85vmax] w-[85vmax] rounded-full"
        style={{
          background:
            "radial-gradient(circle, rgba(var(--vu-accent-pale-rgb),0.20) 0%, rgba(var(--vu-accent-pale-rgb),0.06) 38%, transparent 66%)",
        }}
      />

      {/* Grass line with a few small flowers. */}
      <svg
        className="absolute inset-x-0 bottom-0 h-[16vh] min-h-24 w-full"
        viewBox="0 0 1024 120"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="garden-grass" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" style={{ stopColor: "var(--vu-box-top)" }} />
            <stop offset="1" style={{ stopColor: "var(--vu-box-end)" }} />
          </linearGradient>
        </defs>
        <path d="M0 96 C 160 78, 320 104, 512 88 S 860 76, 1024 94 L1024 120 L0 120 Z" fill="url(#garden-grass)" opacity="0.9" />
        {BLADES.map((blade) => (
          <path
            key={blade.x}
            d={`M${blade.x} 120 Q ${blade.x + blade.lean} ${120 - blade.height * 0.6} ${blade.x + blade.lean * 2} ${120 - blade.height}`}
            style={{ stroke: "var(--vu-box-top)" }}
            strokeWidth="3"
            strokeLinecap="round"
            fill="none"
            opacity="0.75"
          />
        ))}
        {FLOWERS.map((flower) => (
          <g key={flower.x} transform={`translate(${flower.x} ${flower.y})`}>
            {[0, 72, 144, 216, 288].map((angle) => (
              <ellipse
                key={angle}
                cx="0"
                cy={-flower.r}
                rx={flower.r * 0.55}
                ry={flower.r}
                style={{ fill: "var(--vu-accent)" }}
                opacity="0.85"
                transform={`rotate(${angle})`}
              />
            ))}
            <circle r={flower.r * 0.45} style={{ fill: "var(--vu-accent-cream)" }} />
          </g>
        ))}
      </svg>

      {!reduce &&
        POLLEN.map((mote, index) => {
          const glow = mote.size * 3;
          const style: ParticleStyle = {
            "--fx": `${mote.sway}px`,
            "--fy": `${-mote.rise}px`,
            left: `${mote.left}%`,
            top: `${mote.top}%`,
            width: glow,
            height: glow,
            backgroundImage:
              "radial-gradient(circle, var(--vu-accent-cream) 0%, var(--vu-accent-cream) 30%, transparent 70%)",
            animation: `vu-float ${mote.duration.toFixed(1)}s ease-in-out ${mote.delay.toFixed(1)}s infinite both`,
          };
          return <span key={`pollen-${index}`} data-testid="garden-pollen" className="vu-anim absolute rounded-full" style={style} />;
        })}

      {!reduce &&
        PETALS.map((petal, index) => {
          const style: ParticleStyle = {
            "--fx": `${petal.drift}px`,
            "--spin": `${petal.spin}deg`,
            left: `${petal.left}%`,
            width: petal.size,
            height: petal.size * 1.4,
            borderRadius: "80% 0 80% 0",
            backgroundColor: petal.pale ? "var(--vu-accent-pale)" : "var(--vu-accent)",
            animation: `vu-fall ${petal.duration.toFixed(1)}s linear ${petal.delay.toFixed(1)}s infinite both`,
          };
          return <span key={`petal-${index}`} data-testid="garden-petal" className="vu-anim absolute -top-[5%]" style={style} />;
        })}
    </div>
  );
}
