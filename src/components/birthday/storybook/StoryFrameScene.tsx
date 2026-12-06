import { STAR_PATH } from "./StoryAmbient";

/**
 * Storybook placeholder scenery (age 3): a fairy-tale night with a crescent
 * moon, stars hanging on threads and soft hills, instead of the plain star
 * field. Deterministic, decorative only.
 */
export default function StoryFrameScene() {
  return (
    <svg
      aria-hidden="true"
      data-testid="story-frame-scene"
      viewBox="0 0 200 250"
      preserveAspectRatio="xMidYMax slice"
      className="absolute inset-0 h-full w-full"
    >
      <circle cx="160" cy="44" r="60" style={{ fill: "var(--vu-accent)" }} opacity="0.08" />
      <path
        d="M168 26 a20 20 0 1 0 6 34 a16 16 0 1 1 -6 -34 z"
        style={{ fill: "var(--vu-accent-cream)" }}
        opacity="0.9"
      />
      {[
        [26, 34, 7],
        [58, 58, 5],
        [96, 26, 6],
        [128, 70, 4.5],
      ].map(([x, thread, r]) => (
        <g key={x}>
          <path d={`M${x} 0 V${thread}`} style={{ stroke: "var(--vu-accent)" }} strokeOpacity="0.5" strokeWidth="0.6" />
          <path
            d={STAR_PATH}
            transform={`translate(${x} ${thread + r - 1}) scale(${r})`}
            style={{ fill: "var(--vu-accent)" }}
          />
        </g>
      ))}
      <path d="M0 206 C 46 186, 104 212, 200 194 L200 250 L0 250 Z" style={{ fill: "var(--vu-secondary)" }} opacity="0.6" />
      <path d="M0 226 C 64 212, 138 236, 200 218 L200 250 L0 250 Z" style={{ fill: "var(--vu-box-end)" }} opacity="0.9" />
      {[
        [40, 120],
        [150, 130],
        [80, 150],
        [180, 100],
        [20, 170],
        [118, 108],
      ].map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="1.4" style={{ fill: "var(--vu-accent-cream)" }} opacity="0.7" />
      ))}
    </svg>
  );
}
