import { CloudShapes } from "./Cloud";

/**
 * Sky placeholder scenery (age 4): a sun, soft clouds and a kite on its
 * string, instead of the plain star field. Deterministic, decorative only.
 */
export default function SkyFrameScene() {
  return (
    <svg
      aria-hidden="true"
      data-testid="sky-frame-scene"
      viewBox="0 0 200 250"
      preserveAspectRatio="xMidYMax slice"
      className="absolute inset-0 h-full w-full"
    >
      <circle cx="40" cy="42" r="56" style={{ fill: "var(--vu-text)" }} opacity="0.1" />
      <circle cx="40" cy="42" r="16" style={{ fill: "var(--vu-accent-cream)" }} opacity="0.85" />
      {[
        { x: 96, y: 26, s: 0.42 },
        { x: -6, y: 150, s: 0.55 },
        { x: 118, y: 178, s: 0.5 },
      ].map((cloud) => (
        <g key={cloud.x} transform={`translate(${cloud.x} ${cloud.y}) scale(${cloud.s})`} opacity="0.22">
          <CloudShapes style={{ fill: "var(--vu-text)" }} />
        </g>
      ))}
      {/* Kite with its tail and string. */}
      <g transform="translate(150 92) rotate(12)">
        <path d="M0 -18 L13 0 L0 22 L-13 0 Z" style={{ fill: "var(--vu-accent)" }} />
        <path d="M0 -18 L0 22 M-13 0 L13 0" style={{ stroke: "var(--vu-primary)" }} strokeOpacity="0.35" strokeWidth="1" />
        <path d="M0 22 q 6 8 0 14 q -6 8 0 14" fill="none" style={{ stroke: "var(--vu-accent-pale)" }} strokeWidth="1.4" />
      </g>
      <path d="M146 113 Q 136 150 118 172" fill="none" style={{ stroke: "var(--vu-text)" }} strokeOpacity="0.3" strokeWidth="0.8" />
    </svg>
  );
}
