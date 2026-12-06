"use client";

import { useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";

import GlitterBurst from "../GlitterBurst";
import StoryAmbient from "./StoryAmbient";
import StoryBook from "./StoryBook";
import { experienceCopy, formatBirthdayDateEn } from "@/lib/birthday/experience-theme";

interface BookIntroProps {
  onOpen: () => void;
  /**
   * Called the instant the visitor opens the book, before the cover animation
   * runs. That click is the gesture that lets the music start.
   */
  onReveal?: () => void;
  /** Edition age shown (the storybook theme is age 3). */
  age?: number;
}

/**
 * Storybook opening (age 3): a closed storybook. Opening it swings the cover
 * aside, a little star rises out of the pages and the story begins. Same
 * contract as `GiftBoxIntro`: never autoplays, `onReveal` fires on the click
 * itself, and a timer guarantees the story opens even with reduced motion.
 */
export default function BookIntro({ onOpen, onReveal, age = 3 }: BookIntroProps) {
  const copy = experienceCopy(age);
  const reduce = useReducedMotion();
  const openingRef = useRef(false);
  const [opening, setOpening] = useState(false);

  function handleOpen() {
    // Synchronous guard: blocks a second click in the same tick.
    if (openingRef.current) return;
    openingRef.current = true;
    setOpening(true);
    // Music starts inside the click handler (the browser's required gesture).
    onReveal?.();
    window.setTimeout(() => onOpen(), reduce ? 200 : 2200);
  }

  return (
    <section className="relative z-10 mx-auto flex min-h-dvh w-full max-w-3xl flex-col items-center justify-center gap-10 px-6 py-20 text-center">
      <StoryAmbient />
      <GlitterBurst
        active={opening}
        shape="star"
        durationMs={reduce ? 400 : 2200}
        seed={0x53544f52}
        count={80}
      />

      <motion.div
        animate={opening || reduce ? { y: 0 } : { y: [0, -6, 0] }}
        transition={opening || reduce ? { duration: 0.3 } : { duration: 3.4, repeat: Infinity, ease: "easeInOut" }}
      >
        <StoryBook opening={opening} reduce={Boolean(reduce)} size="lg" title={copy.title} testId="story-cover" />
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
          onClick={handleOpen}
          disabled={opening}
          aria-label={copy.introAriaLabel}
          className="mt-2 inline-flex items-center justify-center gap-3 rounded-full bg-gradient-to-b from-[color:var(--vu-accent-pale)] to-[color:var(--vu-accent-warm)] px-9 py-4 font-sans text-xs font-bold uppercase tracking-[0.28em] text-[color:var(--vu-on-accent)] shadow-[0_14px_45px_-15px_rgba(var(--vu-accent-rgb),0.75)] transition duration-300 hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--vu-accent-soft)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70"
        >
          {opening ? copy.introBusy : copy.introButton}
        </button>
      </div>
    </section>
  );
}
