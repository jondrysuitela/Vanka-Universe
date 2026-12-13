"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import "@/components/archive/archive-paper.css";

import {
  PRINT_HEIGHT,
  PRINT_WIDTH,
  layoutSheet,
  roughRectangle,
  type Ornament,
} from "@/components/archive/paper-sheet-layout";
import {
  experienceMediaUrl,
  formatMemoryDate,
  type VisitorExperiencePhoto,
} from "@/lib/archive/visitor";

/** Photos this many steps away (or closer) from the one in view load their image. */
const LOAD_RADIUS = 2;

interface Camera {
  x: number;
  y: number;
  scale: number;
  rotate: number;
}

/** Shorter titles write large; long ones smaller, so two lines hold them. */
export function captionSize(caption: string): number {
  const length = caption.length;
  if (length <= 22) return 30;
  if (length <= 36) return 25;
  return 21;
}

const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/**
 * The archive photos as prints on a sheet of old paper, with pressed flowers,
 * stamps and ink doodles around them.
 *
 * A "camera" (a transform on the whole sheet) glides from one print to the
 * next and straightens it; the other prints stay soft and faded. Once the
 * camera settles, an ink line draws from the previous print and a hand-drawn
 * frame sketches itself around the one in view. Under reduced motion the
 * camera jumps and nothing draws.
 *
 * Only prints near the one in view load their image, so a long archive does
 * not download every photo at once. Images stream only through the
 * authenticated visitor proxy.
 */
export default function ArchivePaperSheet({
  photos,
  index,
  reduce,
}: {
  photos: VisitorExperiencePhoto[];
  index: number;
  reduce: boolean;
}) {
  const layout = useMemo(() => layoutSheet(photos.length), [photos.length]);
  const stageRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const camera = useRef<Camera | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [settled, setSettled] = useState(-1);

  // Track the stage size: the camera frames a print relative to it.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const measure = () => setSize({ width: stage.clientWidth, height: stage.clientHeight });
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(stage);
    return () => observer.disconnect();
  }, []);

  // Glide the camera to the print in view.
  useEffect(() => {
    const sheet = sheetRef.current;
    const print = layout.prints[index];
    if (!sheet || !print || size.width === 0 || size.height === 0) return;

    const share = size.width < 640 ? 0.86 : 0.62;
    const target: Camera = {
      x: print.x + PRINT_WIDTH / 2,
      y: print.y + PRINT_HEIGHT / 2,
      scale: Math.min((size.width * share) / PRINT_WIDTH, (size.height * 0.74) / PRINT_HEIGHT),
      rotate: -print.rotate,
    };
    const place = (c: Camera) => {
      sheet.style.transform = `translate(${size.width / 2}px, ${size.height / 2}px) rotate(${c.rotate}deg) scale(${c.scale}) translate(${-c.x}px, ${-c.y}px)`;
    };

    const from = camera.current;
    if (reduce || !from) {
      camera.current = target;
      place(target);
      setSettled(index);
      return;
    }

    const distance = Math.hypot(target.x - from.x, target.y - from.y);
    const duration = 1400 + Math.min(distance, 1600) * 0.35;
    // A slight pull-back mid-way, never a fly-through.
    const lift = Math.min(0.12, distance / 9000);
    const start = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const e = easeInOutCubic(t);
      const current: Camera = {
        x: from.x + (target.x - from.x) * e,
        y: from.y + (target.y - from.y) * e,
        scale: (from.scale + (target.scale - from.scale) * e) * (1 - Math.sin(Math.PI * t) * lift),
        rotate: from.rotate + (target.rotate - from.rotate) * e,
      };
      camera.current = current;
      place(current);
      if (t < 1) frame = requestAnimationFrame(step);
      else setSettled(index);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [index, layout, size, reduce]);

  const count = photos.length;
  const near = (i: number) => {
    const d = Math.abs(i - index);
    return Math.min(d, count - d) <= LOAD_RADIUS;
  };
  const ornaments = (list: Ornament[]) =>
    list.map((o, i) => (
      <g
        key={i}
        transform={`translate(${o.x} ${o.y}) rotate(${o.rotate}) scale(${o.scale})`}
        className={o.dried ? "archive-dried" : undefined}
        // Markup built only from constants in paper-sheet-layout.ts.
        dangerouslySetInnerHTML={{ __html: o.markup }}
      />
    ));
  const layer = { width: layout.width, height: layout.height };
  const viewBox = `0 0 ${layout.width} ${layout.height}`;
  const tapeStyle = {
    middle: { top: -16, left: "50%", marginLeft: -65, transform: "rotate(-3deg)" },
    left: { top: -12, left: -30, transform: "rotate(-38deg)" },
    right: { top: -12, right: -30, transform: "rotate(36deg)" },
  } as const;

  return (
    <div ref={stageRef} className="absolute inset-0 overflow-hidden bg-[#e4d6b8]">
      <div
        ref={sheetRef}
        className="absolute left-0 top-0 origin-top-left"
        style={{ ...layer, willChange: "transform" }}
      >
        <div className="archive-paper" aria-hidden="true" />
        <div className="archive-crease-v" aria-hidden="true" style={{ left: layout.creases.x, transform: "rotate(1deg)" }} />
        <div className="archive-crease-h" aria-hidden="true" style={{ top: layout.creases.y, transform: "rotate(-0.6deg)" }} />

        <svg className="archive-layer" aria-hidden="true" style={layer} viewBox={viewBox}>
          {ornaments(layout.below)}
        </svg>

        {/* The travel line: a faint dotted trail, inked over once visited. */}
        <svg className="archive-layer" aria-hidden="true" style={layer} viewBox={viewBox}>
          {layout.routes.map((d, k) => (
            <g key={k}>
              <path d={d} className="archive-ink" strokeWidth={2} strokeDasharray="2 12" opacity={0.35} />
              <path
                d={d}
                pathLength={1}
                className="archive-route"
                style={{ strokeDasharray: 1, strokeDashoffset: k < settled ? 0 : 1 }}
              />
            </g>
          ))}
        </svg>

        {photos.map((photo, i) => {
          const place = layout.prints[i];
          const active = i === index;
          const caption = photo.title || formatMemoryDate(photo.memoryDate) || "";
          return (
            <div
              key={photo.mediaId}
              data-testid={active ? "archive-slide" : undefined}
              data-media-id={active ? photo.mediaId : undefined}
              aria-hidden={active ? undefined : true}
              className={`archive-print${active ? " is-active" : ""}`}
              style={{ left: place.x, top: place.y, transform: `rotate(${place.rotate}deg)` }}
            >
              <div className="archive-tape" style={tapeStyle[place.tape]} />
              <div className="archive-print-photo">
                {near(i) && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={experienceMediaUrl(photo.mediaId)}
                    alt={active ? photo.title || photo.description || "Foto kenangan" : ""}
                    decoding="async"
                    fetchPriority={active ? "high" : "low"}
                    draggable={false}
                    className="h-full w-full select-none object-contain"
                  />
                )}
              </div>
              <div
                className="archive-print-caption"
                aria-hidden="true"
                style={{ fontSize: captionSize(caption) }}
              >
                <span>{caption}</span>
              </div>
              <svg
                className="archive-sketch"
                aria-hidden="true"
                viewBox={`0 0 ${PRINT_WIDTH + 68} ${PRINT_HEIGHT + 68}`}
                preserveAspectRatio="none"
              >
                <path
                  d={roughRectangle(i, PRINT_WIDTH + 68, PRINT_HEIGHT + 68)}
                  pathLength={1}
                  style={{ strokeDasharray: 1, strokeDashoffset: active && settled === i ? 0 : 1 }}
                />
              </svg>
            </div>
          );
        })}

        <svg className="archive-layer" aria-hidden="true" style={layer} viewBox={viewBox}>
          {ornaments(layout.above)}
        </svg>
      </div>

      {/* Darker, aged edges of the sheet. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 shadow-[inset_0_0_120px_rgba(90,60,20,0.45),inset_0_0_30px_rgba(90,60,20,0.3)]"
      />
    </div>
  );
}
