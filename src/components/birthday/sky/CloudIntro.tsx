"use client";

import { useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";

import GlitterBurst from "../GlitterBurst";
import Cloud from "./Cloud";
import SkyAmbient from "./SkyAmbient";
import { experienceCopy, formatBirthdayDateEn } from "@/lib/birthday/experience-theme";

interface CloudIntroProps {
  onOpen: () => void;
  /**
   * Called the instant the visitor jumps, before the bounce animation runs.
   * That click is the gesture that lets the music start.
   */
  onReveal?: () => void;
  /** Edition age shown (the sky theme is age 4). */
  age?: number;
}

/**
 * Sky opening (age 4): the first cloud, floating and waiting. Jumping onto it
 * squashes the cloud like a trampoline, bounces it back up and puffs little
 * clouds everywhere, then the story begins. Same contract as `GiftBoxIntro`:
 * never autoplays, `onReveal` fires on the click itself, and a timer
 * guarantees the story opens even with reduced motion.
 */
export default function CloudIntro({ onOpen, onReveal, age = 4 }: CloudIntroProps) {
  const copy = experienceCopy(age);
  const reduce = useReducedMotion();
  const jumpingRef = useRef(false);
  const [jumping, setJumping] = useState(false);

  function handleJump() {
    // Synchronous guard: blocks a second click in the same tick.
    if (jumpingRef.current) return;
    jumpingRef.current = true;
    setJumping(true);
    // Music starts inside the click handler (the browser's required gesture).
    onReveal?.();
    window.setTimeout(() => onOpen(), reduce ? 200 : 2000);
  }

  return (
    <section className="relative z-10 mx-auto flex min-h-dvh w-full max-w-3xl flex-col items-center justify-center gap-8 px-6 py-20 text-center">
      <SkyAmbient />
      <GlitterBurst active={jumping} shape="puff" durationMs={reduce ? 400 : 2000} seed={0x534b5921} count={60} />

      {/* The first cloud: floats, then squashes and bounces when jumped on. */}
      <motion.div
        aria-hidden="true"
        data-testid="sky-first-cloud"
        className="relative w-72 sm:w-96"
        style={{ transformOrigin: "50% 90%" }}
        initial={false}
        animate={
          jumping
            ? reduce
              ? { y: -10 }
              : { scaleY: [1, 0.72, 1.12, 0.96, 1], scaleX: [1, 1.14, 0.94, 1.02, 1], y: [0, 10, -46, -20, -30] }
            : reduce
              ? { y: 0 }
              : { y: [0, -10, 0] }
        }
        transition={
          jumping
            ? { duration: reduce ? 0 : 1.1, ease: "easeOut", times: [0, 0.2, 0.5, 0.75, 1] }
            : { duration: 3.4, repeat: Infinity, ease: "easeInOut" }
        }
      >
        <Cloud className="h-auto w-full drop-shadow-[0_20px_30px_rgba(0,0,0,0.35)]" />
        {/* A happy little face on the cloud. */}
        <svg viewBox="0 0 200 120" className="absolute inset-0 h-full w-full">
          <circle cx="84" cy="80" r="4" style={{ fill: "var(--vu-primary)" }} />
          <circle cx="120" cy="80" r="4" style={{ fill: "var(--vu-primary)" }} />
          <path d="M92 92 Q 102 102 112 92" fill="none" style={{ stroke: "var(--vu-primary)" }} strokeWidth="3" strokeLinecap="round" />
          <circle cx="72" cy="90" r="6" style={{ fill: "var(--vu-accent)" }} opacity="0.5" />
          <circle cx="132" cy="90" r="6" style={{ fill: "var(--vu-accent)" }} opacity="0.5" />
        </svg>
      </motion.div>

      {/* Copy + action */}
      <div className="flex flex-col items-center gap-4">
        <span className="rounded-full border border-[color:var(--vu-accent)]/45 bg-[color:var(--vu-primary)]/70 px-5 py-2 font-sans text-[0.68rem] font-medium uppercase tracking-[0.4em] text-[color:var(--vu-accent-soft)] backdrop-blur-md">
          {formatBirthdayDateEn(age)}
        </span>
        <h1 className="bg-gradient-to-b from-[color:var(--vu-text)] via-[color:var(--vu-accent-light)] to-[color:var(--vu-accent-deep)] bg-clip-text font-display text-4xl leading-[1.05] text-transparent drop-shadow-[0_0_22px_rgba(var(--vu-accent-rgb),0.35)] sm:text-6xl">
          {copy.title}
        </h1>
        <p className="max-w-md font-serif text-lg italic text-white/80 sm:text-xl">{copy.introPrompt}</p>
        <button
          type="button"
          onClick={handleJump}
          disabled={jumping}
          aria-label={copy.introAriaLabel}
          className="mt-2 inline-flex items-center justify-center gap-3 rounded-full bg-gradient-to-b from-[color:var(--vu-accent-pale)] to-[color:var(--vu-accent-warm)] px-9 py-4 font-sans text-xs font-bold uppercase tracking-[0.28em] text-[color:var(--vu-on-accent)] shadow-[0_14px_45px_-15px_rgba(var(--vu-accent-rgb),0.75)] transition duration-300 hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--vu-accent-soft)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70"
        >
          {jumping ? copy.introBusy : copy.introButton}
        </button>
      </div>
    </section>
  );
}
