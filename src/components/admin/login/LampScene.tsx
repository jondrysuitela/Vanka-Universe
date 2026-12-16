"use client";

import { useEffect, useRef, type ReactNode } from "react";

import "./admin-lamp.css";

/** How far (px) the cord must be pulled before it switches the lamp. */
const PULL_TRIGGER = 28;
const PULL_MAX = 70;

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
 * The admin login as a dark room with a desk lamp. Pulling the cord (drag it
 * down, click it, or press Enter) switches the lamp on: the room warms up and
 * the login card rises into the light. Pulling again switches it off and
 * hides the card. The card is `inert` while dark, so it cannot be focused or
 * submitted unseen.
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
  const cordRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ startY: number; pull: number; id: number } | null>(null);
  const litRef = useRef(lit);

  useEffect(() => {
    litRef.current = lit;
  }, [lit]);

  function toggle() {
    const next = !litRef.current;
    playSwitch(next);
    onToggle(next);
  }

  // Enter anywhere (outside a field) switches the lamp on.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key !== "Enter" || litRef.current || event.defaultPrevented) return;
      const target = event.target;
      if (target instanceof Element && target.closest("input, textarea, select, button, a")) return;
      event.preventDefault();
      playSwitch(true);
      onToggle(true);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onToggle]);

  function setPull(px: number) {
    cordRef.current?.style.setProperty("--pull", `${px}px`);
  }

  function onPointerDown(event: React.PointerEvent<HTMLButtonElement>) {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { startY: event.clientY, pull: 0, id: event.pointerId };
    cordRef.current?.classList.remove("is-released");
  }

  function onPointerMove(event: React.PointerEvent<HTMLButtonElement>) {
    const state = drag.current;
    if (!state || state.id !== event.pointerId) return;
    const dy = Math.max(0, event.clientY - state.startY);
    // Resistance: the cord stretches less the further it is pulled.
    state.pull = PULL_MAX * (1 - Math.exp(-dy / PULL_MAX));
    setPull(state.pull);
  }

  function onPointerUp(event: React.PointerEvent<HTMLButtonElement>) {
    const state = drag.current;
    if (!state || state.id !== event.pointerId) return;
    drag.current = null;
    cordRef.current?.classList.add("is-released");
    setPull(0);
    // A tap (no real pull) also counts as a pull.
    if (state.pull >= PULL_TRIGGER || state.pull < 4) toggle();
  }

  return (
    <div className={`lamp-room${lit ? " is-lit" : ""}`}>
      <div className="lamp-room-glow" aria-hidden="true" />

      <div className="relative z-10 mx-auto flex min-h-screen max-w-5xl flex-col items-center justify-center gap-6 px-4 py-10 md:flex-row md:gap-4">
        {/* ------------------------------------------------------------ lamp */}
        <div className="relative w-[210px] shrink-0 sm:w-[260px] md:w-[320px]">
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

            {/* base */}
            <ellipse cx="110" cy="334" rx="66" ry="12" fill="#000" opacity="0.45" />
            <path d="M58 330 Q110 304 162 330 Z" fill="url(#lamp-metal)" stroke="#4b5679" strokeWidth="1" />
            {/* arms and joints */}
            <line x1="110" y1="318" x2="150" y2="204" stroke="url(#lamp-metal)" strokeWidth="9" strokeLinecap="round" />
            <line x1="150" y1="204" x2="104" y2="116" stroke="url(#lamp-metal)" strokeWidth="9" strokeLinecap="round" />
            <circle cx="150" cy="204" r="8" fill="#c9a45c" />
            <circle cx="110" cy="318" r="6" fill="#c9a45c" />

            {/* shade, bulb and beam, tilted toward the card */}
            <g transform="translate(118 122) rotate(-58)">
              <polygon className="lamp-beam" points="-46,48 46,48 300,760 -300,760" fill="url(#lamp-beam)" />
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
          </svg>

          {/* pull cord, hanging from the shade's rim */}
          <div ref={cordRef} className="lamp-cord" style={{ left: "60%", top: "30.5%", height: "30%" }}>
            <span className="lamp-cord-line" aria-hidden="true" />
            <button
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
          </div>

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
