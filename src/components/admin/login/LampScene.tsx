"use client";

import { useEffect, useRef, type ReactNode } from "react";

import "./admin-lamp.css";

/* Lamp drawing is in a 300×360 viewBox. Points below are in those units. */
const VIEW_W = 300;
const PIVOT = { x: 104, y: 116 }; // joint the lamp head turns around
const ANCHOR = { x: 180, y: 110 }; // where the cord leaves the shade
const CORD_LENGTH = 108; // resting cord length
/**
 * Extra head tilt (deg, clockwise) on narrow screens, where the card sits
 * below the lamp: the shade turns to face down so the beam falls on the card.
 */
const PHONE_TILT = 50;
const PHONE_QUERY = "(max-width: 767px)";

/* Rope simulation (Verlet), in CSS pixels, one step per animation frame. */
const SEGMENTS = 12;
const GRAVITY = 0.42;
const DAMPING = 0.972;
const ITERATIONS = 14;
/** How far (px) below its resting point the knob must be pulled to switch. */
const PULL_TRIGGER = 26;
/** A press that moves less than this (px) is a tap, which also switches. */
const TAP_SLOP = 5;

interface Point {
  x: number;
  y: number;
  px: number;
  py: number;
}

/** A soft switch click, and a short warm hum when the lamp comes on. */
function playSwitch(on: boolean): void {
  try {
    const AudioCtx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const click = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.03), ctx.sampleRate);
    const data = click.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const source = ctx.createBufferSource();
    source.buffer = click;
    const clickGain = ctx.createGain();
    clickGain.gain.value = 0.25;
    source.connect(clickGain).connect(ctx.destination);
    source.start(now);

    if (on) {
      const hum = ctx.createOscillator();
      const humGain = ctx.createGain();
      hum.type = "sine";
      hum.frequency.setValueAtTime(118, now + 0.04);
      humGain.gain.setValueAtTime(0.0001, now);
      humGain.gain.linearRampToValueAtTime(0.05, now + 0.09);
      humGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);
      hum.connect(humGain).connect(ctx.destination);
      hum.start(now + 0.04);
      hum.stop(now + 0.65);
    }
    window.setTimeout(() => void ctx.close().catch(() => {}), 900);
  } catch {
    // No audio: the light alone is enough.
  }
}

/**
 * The admin login as a dark room with a desk lamp. The pull cord is a little
 * rope: drag it anywhere, let go and it swings back; pulling it down (or a
 * tap, or Enter) switches the lamp. The lamp head dips with the pull and
 * bobs when it switches. When lit, the room warms up and the login card
 * rises into the light; pulling again switches it off and hides the card.
 * The card is `inert` while dark, so it cannot be focused or submitted unseen.
 *
 * The rope runs on requestAnimationFrame only while it moves; at rest
 * nothing is animated.
 */
export default function LampScene({
  lit,
  onToggle,
  children,
}: {
  lit: boolean;
  onToggle: (next: boolean) => void;
  children: ReactNode;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const knobRef = useRef<HTMLButtonElement>(null);
  const tipRef = useRef<HTMLSpanElement>(null);
  const headRef = useRef<SVGGElement>(null);
  const beamRef = useRef<SVGGElement>(null);
  const litRef = useRef(lit);
  const onToggleRef = useRef(onToggle);

  // All mutable animation state lives here (never in React state).
  const sim = useRef({
    points: [] as Point[],
    scale: 1,
    angle: 0, // lamp head rotation (deg)
    tilt: 0, // resting head tilt for the layout (deg)
    angleV: 0,
    drag: null as null | { id: number; x: number; y: number; startX: number; startY: number; moved: number },
    frame: 0,
    calm: 0,
    reduce: false,
  });

  useEffect(() => {
    litRef.current = lit;
    onToggleRef.current = onToggle;
  }, [lit, onToggle]);

  useEffect(() => {
    const s = sim.current;
    const box = boxRef.current;
    if (!box) return;
    s.reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

    function anchor(): { x: number; y: number } {
      // The anchor turns with the lamp head around the pivot.
      const rad = ((s.angle + s.tilt) * Math.PI) / 180;
      const dx = ANCHOR.x - PIVOT.x;
      const dy = ANCHOR.y - PIVOT.y;
      return {
        x: (PIVOT.x + dx * Math.cos(rad) - dy * Math.sin(rad)) * s.scale,
        y: (PIVOT.y + dx * Math.sin(rad) + dy * Math.cos(rad)) * s.scale,
      };
    }

    function restLength(): number {
      return CORD_LENGTH * s.scale;
    }

    function reset() {
      const a = anchor();
      const seg = restLength() / SEGMENTS;
      s.points = Array.from({ length: SEGMENTS + 1 }, (_, i) => ({
        x: a.x,
        y: a.y + i * seg,
        px: a.x,
        py: a.y + i * seg,
      }));
    }

    function draw() {
      const p = s.points;
      if (p.length === 0) return;
      let d = `M${p[0].x.toFixed(1)} ${p[0].y.toFixed(1)}`;
      for (let i = 1; i < p.length - 1; i += 1) {
        const mx = (p[i].x + p[i + 1].x) / 2;
        const my = (p[i].y + p[i + 1].y) / 2;
        d += ` Q${p[i].x.toFixed(1)} ${p[i].y.toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
      }
      const end = p[p.length - 1];
      d += ` L${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
      pathRef.current?.setAttribute("d", d);
      const knob = `translate(${end.x.toFixed(1)}px, ${end.y.toFixed(1)}px)`;
      if (knobRef.current) knobRef.current.style.transform = `${knob} translate(-50%, -20%)`;
      if (tipRef.current) tipRef.current.style.transform = `${knob} translate(18px, -50%)`;
      const turn = `rotate(${(s.angle + s.tilt).toFixed(2)} ${PIVOT.x} ${PIVOT.y})`;
      headRef.current?.setAttribute("transform", turn);
      beamRef.current?.setAttribute("transform", turn);
    }

    function step(): number {
      const p = s.points;
      const a = anchor();
      const rest = restLength();
      let seg = rest / SEGMENTS;
      const drag = s.drag;

      // Lamp head: a spring, dipped by how far the cord is pulled down.
      let target = 0;
      if (drag) {
        const pullDown = drag.y - (a.y + rest);
        target = Math.max(-2, Math.min(9, pullDown / (6 * s.scale)));
      }
      s.angleV = (s.angleV + (target - s.angle) * 0.09) * 0.84;
      s.angle += s.angleV;

      let energy = Math.abs(s.angleV) * 4;
      for (let i = 1; i < p.length; i += 1) {
        const pt = p[i];
        const vx = (pt.x - pt.px) * DAMPING;
        const vy = (pt.y - pt.py) * DAMPING;
        pt.px = pt.x;
        pt.py = pt.y;
        pt.x += vx;
        pt.y += vy + GRAVITY * s.scale;
        energy += Math.abs(vx) + Math.abs(vy);
      }
      p[0].x = a.x;
      p[0].y = a.y;

      const last = p[p.length - 1];
      if (drag) {
        // Hold the knob under the pointer, at most 1.6× the cord away; the
        // cord stretches instead of snapping.
        let tx = drag.x - a.x;
        let ty = drag.y - a.y;
        const dist = Math.hypot(tx, ty) || 1;
        const max = rest * 1.6;
        if (dist > max) {
          tx = (tx / dist) * max;
          ty = (ty / dist) * max;
        }
        last.x = a.x + tx;
        last.y = a.y + ty;
        seg = Math.max(seg, Math.min(dist, max) / SEGMENTS);
      }

      for (let k = 0; k < ITERATIONS; k += 1) {
        for (let i = 0; i < p.length - 1; i += 1) {
          const p1 = p[i];
          const p2 = p[i + 1];
          const dx = p2.x - p1.x;
          const dy = p2.y - p1.y;
          const dist = Math.hypot(dx, dy) || 0.0001;
          const diff = (dist - seg) / dist;
          const firstFixed = i === 0;
          const lastFixed = drag !== null && i + 1 === p.length - 1;
          if (firstFixed && lastFixed) continue;
          if (firstFixed) {
            p2.x -= dx * diff;
            p2.y -= dy * diff;
          } else if (lastFixed) {
            p1.x += dx * diff;
            p1.y += dy * diff;
          } else {
            p1.x += dx * diff * 0.5;
            p1.y += dy * diff * 0.5;
            p2.x -= dx * diff * 0.5;
            p2.y -= dy * diff * 0.5;
          }
        }
        p[0].x = a.x;
        p[0].y = a.y;
      }
      return energy;
    }

    function loop() {
      s.frame = 0;
      const energy = step();
      draw();
      s.calm = s.drag || energy > 0.02 ? 0 : s.calm + 1;
      // Keep running until the rope has been still for a while.
      if (s.calm < 30) s.frame = requestAnimationFrame(loop);
    }

    function wake() {
      if (!s.frame && !s.reduce) s.frame = requestAnimationFrame(loop);
    }

    function measure() {
      const width = box?.clientWidth ?? 0;
      s.scale = width > 0 ? width / VIEW_W : 1;
      s.tilt = window.matchMedia?.(PHONE_QUERY).matches ? PHONE_TILT : 0;
      reset();
      draw();
    }

    measure();
    // A small swing when the page opens, so the cord looks like a cord.
    if (!s.reduce) {
      const end = s.points[s.points.length - 1];
      end.px -= 6 * s.scale;
      wake();
    }

    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(box);
    (s as { wake?: () => void }).wake = wake;
    return () => {
      observer?.disconnect();
      cancelAnimationFrame(s.frame);
      s.frame = 0;
    };
  }, []);

  function wakeRope() {
    (sim.current as { wake?: () => void }).wake?.();
  }

  function toggle() {
    const next = !litRef.current;
    playSwitch(next);
    onToggleRef.current(next);
    // The head bobs, and the cord gets a tug.
    const s = sim.current;
    s.angleV += next ? 2.2 : -1.6;
    const end = s.points[s.points.length - 1];
    if (end) end.py -= 7 * s.scale;
    wakeRope();
  }

  // Enter anywhere (outside a field) switches the lamp on.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Enter" || litRef.current || event.defaultPrevented) return;
      const target = event.target;
      if (target instanceof Element && target.closest("input, textarea, select, button, a")) return;
      event.preventDefault();
      toggle();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // toggle only reads refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function local(event: React.PointerEvent): { x: number; y: number } {
    const rect = boxRef.current?.getBoundingClientRect();
    return { x: event.clientX - (rect?.left ?? 0), y: event.clientY - (rect?.top ?? 0) };
  }

  function onPointerDown(event: React.PointerEvent<HTMLButtonElement>) {
    if (event.button !== 0) return;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Not capturable (synthetic event): moves still arrive while over the knob.
    }
    const at = local(event);
    sim.current.drag = { id: event.pointerId, x: at.x, y: at.y, startX: at.x, startY: at.y, moved: 0 };
    wakeRope();
  }

  function onPointerMove(event: React.PointerEvent<HTMLButtonElement>) {
    const drag = sim.current.drag;
    if (!drag || drag.id !== event.pointerId) return;
    const at = local(event);
    drag.x = at.x;
    drag.y = at.y;
    drag.moved = Math.max(drag.moved, Math.hypot(at.x - drag.startX, at.y - drag.startY));
    wakeRope();
  }

  function onPointerUp(event: React.PointerEvent<HTMLButtonElement>) {
    const s = sim.current;
    const drag = s.drag;
    if (!drag || drag.id !== event.pointerId) return;
    s.drag = null;
    const restY = (ANCHOR.y + CORD_LENGTH) * s.scale;
    const pulledDown = drag.y - restY;
    // A stretched cord would fling itself up when let go: keep only a third
    // of its speed so it springs back and swings, but stays below the shade.
    s.points.forEach((pt) => {
      pt.px = pt.x - (pt.x - pt.px) / 3;
      pt.py = pt.y - (pt.y - pt.py) / 3;
    });
    const end = s.points[s.points.length - 1];
    if (end) {
      const a = (s.points[0] ?? end);
      // Shorten the stretch at once, along the cord, so the rebound is soft.
      const dx = end.x - a.x;
      const dy = end.y - a.y;
      const dist = Math.hypot(dx, dy) || 1;
      const rest = CORD_LENGTH * s.scale;
      if (dist > rest) {
        const k = rest / dist;
        s.points.forEach((pt, i) => {
          if (i === 0) return;
          pt.x = a.x + (pt.x - a.x) * k;
          pt.y = a.y + (pt.y - a.y) * k;
          pt.px = pt.x;
          pt.py = pt.y;
        });
      }
    }
    wakeRope();
    if (pulledDown >= PULL_TRIGGER || drag.moved < TAP_SLOP) toggle();
  }

  return (
    <div className={`lamp-room${lit ? " is-lit" : ""}`}>
      <div className="lamp-room-glow" aria-hidden="true" />

      <div className="relative z-10 mx-auto flex min-h-screen max-w-5xl flex-col items-center justify-center gap-6 px-4 py-10 md:flex-row md:gap-4">
        {/* ------------------------------------------------------------ lamp */}
        <div ref={boxRef} className="relative w-[210px] shrink-0 sm:w-[260px] md:w-[320px]">
          <svg viewBox="0 0 300 360" className="lamp-svg block h-auto w-full" aria-hidden="true">
            <defs>
              <linearGradient id="lamp-beam" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#ffe7a8" stopOpacity="0.38" />
                <stop offset="1" stopColor="#ffe7a8" stopOpacity="0" />
              </linearGradient>
              <radialGradient id="lamp-bulb-glow">
                <stop offset="0" stopColor="#fff4d0" stopOpacity="0.95" />
                <stop offset="1" stopColor="#ffd98a" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="lamp-metal" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#3a4566" />
                <stop offset="1" stopColor="#1a2036" />
              </linearGradient>
            </defs>

            {/* beam: turns with the head, drawn behind the stand */}
            <g ref={beamRef}>
              <g transform="translate(118 122) rotate(-58)">
                <polygon className="lamp-beam" points="-46,48 46,48 300,760 -300,760" fill="url(#lamp-beam)" />
              </g>
            </g>

            {/* base */}
            <ellipse cx="110" cy="334" rx="66" ry="12" fill="#000" opacity="0.45" />
            <path d="M58 330 Q110 304 162 330 Z" fill="url(#lamp-metal)" stroke="#4b5679" strokeWidth="1" />
            {/* arms and joints */}
            <line x1="110" y1="318" x2="150" y2="204" stroke="url(#lamp-metal)" strokeWidth="9" strokeLinecap="round" />
            <line x1="150" y1="204" x2="104" y2="116" stroke="url(#lamp-metal)" strokeWidth="9" strokeLinecap="round" />
            <circle cx="150" cy="204" r="8" fill="#c9a45c" />
            <circle cx="110" cy="318" r="6" fill="#c9a45c" />

            {/* shade and bulb, tilted toward the card; turns on PIVOT */}
            <g ref={headRef}>
              <g transform="translate(118 122) rotate(-58)">
                <circle className="lamp-bulb-glow" cx="0" cy="48" r="58" fill="url(#lamp-bulb-glow)" />
                <circle className="lamp-bulb" cx="0" cy="44" r="13" />
                <path
                  d="M-14 -16 Q0 -24 14 -16 L50 46 Q0 58 -50 46 Z"
                  fill="url(#lamp-metal)"
                  stroke="#c9a45c"
                  strokeWidth="1.5"
                />
                <circle cx="0" cy="-14" r="7" fill="#c9a45c" />
              </g>
            </g>
          </svg>

          {/* the cord, drawn in CSS pixels over the lamp */}
          <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
            <path ref={pathRef} className="lamp-cord-line" fill="none" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
          <span ref={tipRef} className="lamp-tip" aria-hidden="true">
            {lit ? "Tarik untuk mematikan" : "Tarik untuk menyalakan"}
          </span>
          <button
            ref={knobRef}
            type="button"
            className="lamp-cord-knob"
            aria-label={lit ? "Tarik tali untuk mematikan lampu" : "Tarik tali untuk menyalakan lampu"}
            aria-pressed={lit}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onClick={(event) => {
              // Pointer pulls are handled on pointerup; this is the keyboard.
              if (event.detail === 0) toggle();
            }}
          />

          <p className="lamp-hint mt-10 text-center text-xs tracking-[0.25em] text-[#fdf3d8]/45 uppercase md:mt-12">
            Tarik talinya · atau tekan Enter
          </p>
        </div>

        {/* ------------------------------------------------------------ card */}
        <div className="lamp-card w-full max-w-md" inert={!lit} aria-hidden={!lit}>
          {children}
        </div>
      </div>
    </div>
  );
}
