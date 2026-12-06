import type { CSSProperties } from "react";

/**
 * Cotton cloud shared by the sky theme (age 4, "The Sky Is My Playground").
 * Drawn as a union of circles on a rounded base in a 200 × 120 box, so it can
 * be painted (`Cloud`) or used as a clip path for a photo (`CloudClip`).
 */
export const CLOUD_VIEWBOX = "0 0 200 120";

const BUMPS = [
  { cx: 52, cy: 76, r: 32 },
  { cx: 94, cy: 52, r: 42 },
  { cx: 142, cy: 60, r: 36 },
  { cx: 170, cy: 84, r: 24 },
];
const BASE = { x: 22, y: 76, width: 166, height: 36, rx: 18 };

/** The cloud shapes, to place inside an `<svg>`, `<g>` or `<clipPath>`. */
export function CloudShapes({ style }: { style?: CSSProperties }) {
  return (
    <>
      {BUMPS.map((bump) => (
        <circle key={bump.cx} cx={bump.cx} cy={bump.cy} r={bump.r} style={style} />
      ))}
      <rect {...BASE} style={style} />
    </>
  );
}

/** A painted cloud. */
export default function Cloud({
  className,
  tone = "var(--vu-text)",
  shade = "var(--vu-accent)",
  testId,
}: {
  className?: string;
  /** Main colour of the cloud. */
  tone?: string;
  /** Soft colour of its underside. */
  shade?: string;
  testId?: string;
}) {
  return (
    <svg aria-hidden="true" data-testid={testId} viewBox={CLOUD_VIEWBOX} className={className}>
      <g transform="translate(0 6)" opacity="0.55">
        <CloudShapes style={{ fill: shade }} />
      </g>
      <CloudShapes style={{ fill: tone }} />
    </svg>
  );
}
