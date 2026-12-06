"use client";

import { useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";

import BirthdayAmbientEffects from "./BirthdayAmbientEffects";
import GlitterBurst from "./GlitterBurst";
import { experienceCopy, formatBirthdayDateEn } from "@/lib/birthday/experience-theme";
import { FIRST_THEME_AGE } from "@/lib/birthday/theme-registry";

interface GiftBoxIntroProps {
  onOpen: () => void;
  /**
   * Called the instant the visitor CLICKS the box — before the opening
   * animation runs. This is the user gesture that lets the background music
   * start, so it must fire on the click itself, not when the scene changes.
   */
  onReveal?: () => void;
  /** Edition age (1–17) whose date and title are shown. Defaults to the first edition. */
  age?: number;
}

/** Deterministic star burst vectors — no randomness, so SSR/client match. */
const PARTICLES = Array.from({ length: 14 }, (_, i) => {
  const angle = (i / 14) * Math.PI * 2;
  return { x: Math.cos(angle) * 150, y: Math.sin(angle) * 150, delay: (i % 5) * 0.06 };
});

/**
 * Cinematic opening: a CSS-illustrated gift box that the visitor opens.
 * Purely interactive — never autoplays. Under `prefers-reduced-motion` the
 * decorative motion is skipped but the button and the reveal still work.
 */
export default function GiftBoxIntro({ onOpen, onReveal, age = FIRST_THEME_AGE }: GiftBoxIntroProps) {
  const copy = experienceCopy(age);
  const reduce = useReducedMotion();
  const openingRef = useRef(false);
  const [opening, setOpening] = useState(false);

  function handleOpen() {
    // Synchronous guard: blocks a second click in the same tick.
    if (openingRef.current) return;
    openingRef.current = true;
    setOpening(true);
    // Music starts HERE, inside the click handler, because that is the gesture
    // the browser requires before it will allow audio.
    onReveal?.();
    // A timer guarantees the story is reachable even if motion is reduced or
    // an animation never settles — the visitor can never get stuck.
    window.setTimeout(() => onOpen(), reduce ? 200 : 1700);
  }

  return (
    <section className="relative z-10 mx-auto flex min-h-dvh w-full max-w-3xl flex-col items-center justify-center gap-10 px-6 py-20 text-center">
      <BirthdayAmbientEffects />
      {/*
        Full-screen glitter while the box opens. It plays for exactly as long as
        the box takes to open, so the scene change happens inside the burst
        instead of on a visible cut.
      */}
      <GlitterBurst active={opening} durationMs={reduce ? 400 : 1700} count={130} />

      {/* Gift box illustration (decorative) */}
      <div aria-hidden="true" className="relative">
        <motion.div
          className="relative h-52 w-52 sm:h-64 sm:w-64"
          style={{ perspective: 900 }}
          animate={opening || reduce ? { y: 0 } : { y: [0, -8, 0] }}
          transition={
            opening || reduce
              ? { duration: 0.3 }
              : { duration: 4, repeat: Infinity, ease: "easeInOut" }
          }
        >
          {/* Golden light burst */}
          <motion.div
            className="pointer-events-none absolute left-1/2 top-[35%] h-[300px] w-[300px] -translate-x-1/2 -translate-y-1/2 rounded-full sm:h-[400px] sm:w-[400px]"
            style={{
              backgroundImage:
                "radial-gradient(circle, rgba(var(--vu-accent-pale-rgb),0.95) 0%, rgba(var(--vu-accent-rgb),0.35) 40%, rgba(var(--vu-accent-rgb),0) 70%)",
            }}
            initial={false}
            animate={opening ? { opacity: 1, scale: 1.1 } : { opacity: 0, scale: 0.35 }}
            transition={{ duration: reduce ? 0 : 0.8, ease: "easeOut" }}
          />

          {/* Star particles (skipped entirely under reduced motion) */}
          {!reduce &&
            opening &&
            PARTICLES.map((p, i) => (
              <motion.span
                key={i}
                className="absolute left-1/2 top-[40%] h-1.5 w-1.5 rounded-full bg-[color:var(--vu-accent-pale)]"
                initial={{ opacity: 0, x: 0, y: 0, scale: 0 }}
                animate={{ opacity: [0, 1, 0], x: p.x, y: p.y, scale: [0, 1.4, 0] }}
                transition={{ duration: 1.1, delay: p.delay, ease: "easeOut" }}
              />
            ))}

          {/* Box base */}
          <div className="absolute inset-x-0 bottom-0 h-[76%] rounded-lg border border-[color:var(--vu-accent)]/40 bg-gradient-to-b from-[color:var(--vu-secondary)] via-[color:var(--vu-box-mid)] to-[color:var(--vu-box-end)] shadow-[0_32px_60px_-24px_rgba(0,0,0,0.95)]" />

          {/* Vertical ribbon on the base — loosens as the box opens */}
          <motion.div
            className="absolute bottom-0 left-1/2 h-[76%] w-[13%] -translate-x-1/2 rounded-sm bg-gradient-to-b from-[color:var(--vu-accent-pale)] to-[color:var(--vu-accent-deep)]"
            style={{ transformOrigin: "top center" }}
            initial={false}
            animate={opening ? { opacity: 0.15, scaleY: 0.15 } : { opacity: 1, scaleY: 1 }}
            transition={{ duration: reduce ? 0 : 0.5, ease: "easeOut" }}
          />

          {/* Lid + bow: lifts and tilts back when opened */}
          <motion.div
            className="absolute inset-x-[-7%] top-[4%] z-10 h-[22%]"
            style={{ transformOrigin: "center bottom" }}
            initial={false}
            animate={
              opening
                ? reduce
                  ? { y: -14, rotateX: 0, rotateZ: 0, transformPerspective: 600 }
                  : { y: -74, rotateX: -36, rotateZ: -5, transformPerspective: 600 }
                : { y: 0, rotateX: 0, rotateZ: 0, transformPerspective: 600 }
            }
            transition={{ duration: reduce ? 0 : 0.9, ease: "easeOut" }}
          >
            <div className="relative h-full w-full rounded-md border border-[color:var(--vu-accent)]/60 bg-gradient-to-b from-[color:var(--vu-box-top)] to-[color:var(--vu-box-low)] shadow-[0_18px_30px_-16px_rgba(0,0,0,0.9)]">
              {/* Horizontal ribbon across the lid */}
              <div className="absolute inset-y-0 left-1/2 w-[11%] -translate-x-1/2 bg-gradient-to-b from-[color:var(--vu-accent-pale)] to-[color:var(--vu-accent-deep)]" />
              {/* Bow */}
              <div className="absolute -top-[34%] left-1/2 flex -translate-x-1/2 items-center">
                <span className="h-7 w-11 -rotate-[26deg] rounded-[50%] border border-[color:var(--vu-accent)]/50 bg-gradient-to-br from-[color:var(--vu-accent-pale)] to-[color:var(--vu-accent-deep)]" />
                <span className="-ml-2 h-7 w-11 rotate-[26deg] rounded-[50%] border border-[color:var(--vu-accent)]/50 bg-gradient-to-bl from-[color:var(--vu-accent-pale)] to-[color:var(--vu-accent-deep)]" />
                <span className="absolute left-1/2 h-3.5 w-3.5 -translate-x-1/2 rounded-full bg-[color:var(--vu-text)] shadow-[0_0_12px_rgba(var(--vu-accent-pale-rgb),0.9)]" />
              </div>
            </div>
          </motion.div>
        </motion.div>
      </div>

      {/* Copy + action */}
      <div className="flex flex-col items-center gap-4">
        <span className="rounded-full border border-[color:var(--vu-accent)]/45 bg-[color:var(--vu-primary)]/70 px-5 py-2 font-sans text-[0.68rem] font-medium uppercase tracking-[0.4em] text-[color:var(--vu-accent-soft)] backdrop-blur-md">
          {formatBirthdayDateEn(age)}
        </span>
        <h1 className="gold-glow bg-gradient-to-b from-[color:var(--vu-text)] via-[color:var(--vu-accent-light)] to-[color:var(--vu-accent-deep)] bg-clip-text font-display text-4xl leading-[1.05] text-transparent sm:text-6xl">
          {copy.title}
        </h1>
        <p className="max-w-md font-serif text-lg italic text-white/80 sm:text-xl">
          Something magical is waiting for you…
        </p>
        <button
          type="button"
          onClick={handleOpen}
          disabled={opening}
          aria-label={`Buka hadiah dan mulai cerita ${copy.birthdayId} Vanka`}
          className="mt-2 inline-flex items-center justify-center gap-3 rounded-full bg-gradient-to-b from-[color:var(--vu-accent-pale)] to-[color:var(--vu-accent-warm)] px-9 py-4 font-sans text-xs font-bold uppercase tracking-[0.28em] text-[color:var(--vu-on-accent)] shadow-[0_14px_45px_-15px_rgba(var(--vu-accent-rgb),0.75)] transition duration-300 hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--vu-accent-soft)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70"
        >
          {opening ? "Membuka…" : "Buka Hadiah"}
        </button>
      </div>
    </section>
  );
}
