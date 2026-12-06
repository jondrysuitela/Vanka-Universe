"use client";

import { useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";

import GlitterBurst from "../GlitterBurst";
import GardenAmbient from "./GardenAmbient";
import { experienceCopy, formatBirthdayDateEn } from "@/lib/birthday/experience-theme";

interface SeedIntroProps {
  onOpen: () => void;
  /**
   * Called the instant the visitor touches the seed, before the growing
   * animation runs. That click is the gesture that lets the music start.
   */
  onReveal?: () => void;
  /** Edition age shown (the garden theme is age 2). */
  age?: number;
}

/** Natural soil and seed colours (only used by the garden theme). */
const SOIL_TOP = "#5a4027";
const SOIL_DARK = "#2e2013";
const SEED = "#9a6a35";

const FLOWER_PETALS = [0, 60, 120, 180, 240, 300];

/**
 * Garden opening (age 2): a small seed in the soil. Touching it grows a stem,
 * unfolds two leaves and opens a flower, then the story begins. Same contract
 * as `GiftBoxIntro`: never autoplays, `onReveal` fires on the click itself,
 * and a timer guarantees the story opens even with reduced motion.
 */
export default function SeedIntro({ onOpen, onReveal, age = 2 }: SeedIntroProps) {
  const copy = experienceCopy(age);
  const reduce = useReducedMotion();
  const growingRef = useRef(false);
  const [growing, setGrowing] = useState(false);

  function handleGrow() {
    // Synchronous guard: blocks a second click in the same tick.
    if (growingRef.current) return;
    growingRef.current = true;
    setGrowing(true);
    // Music starts inside the click handler (the browser's required gesture).
    onReveal?.();
    window.setTimeout(() => onOpen(), reduce ? 200 : 2300);
  }

  const grown = growing;
  const t = (seconds: number) => (reduce ? 0 : seconds);

  return (
    <section className="relative z-10 mx-auto flex min-h-dvh w-full max-w-3xl flex-col items-center justify-center gap-8 px-6 py-20 text-center">
      <GardenAmbient />
      <GlitterBurst
        active={growing}
        shape="petal"
        durationMs={reduce ? 400 : 2300}
        seed={0x53454544}
        count={90}
      />

      {/* Seed → sprout → flower (decorative) */}
      <div aria-hidden="true" className="relative" data-testid="garden-seed">
        <motion.svg
          viewBox="0 0 240 260"
          className="h-60 w-56 sm:h-72 sm:w-64"
          animate={growing || reduce ? { y: 0 } : { y: [0, -4, 0] }}
          transition={growing || reduce ? { duration: 0.3 } : { duration: 3.6, repeat: Infinity, ease: "easeInOut" }}
        >
          <defs>
            <radialGradient id="seed-glow" cx="0.5" cy="0.5" r="0.5">
              <stop offset="0" style={{ stopColor: "var(--vu-accent-cream)", stopOpacity: 0.9 }} />
              <stop offset="1" style={{ stopColor: "var(--vu-accent-cream)", stopOpacity: 0 }} />
            </radialGradient>
            <linearGradient id="seed-soil" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" style={{ stopColor: SOIL_TOP }} />
              <stop offset="1" style={{ stopColor: SOIL_DARK }} />
            </linearGradient>
          </defs>

          {/* Light the flower opens into. */}
          <motion.circle
            cx="120"
            cy="86"
            r="110"
            fill="url(#seed-glow)"
            initial={false}
            animate={grown ? { opacity: 0.85, scale: 1 } : { opacity: 0, scale: 0.3 }}
            transition={{ duration: t(1.2), delay: t(1.1), ease: "easeOut" }}
            style={{ transformOrigin: "120px 86px" }}
          />

          {/* Soil mound */}
          <ellipse cx="120" cy="232" rx="96" ry="24" fill="url(#seed-soil)" />

          {/* Stem */}
          <motion.path
            d="M120 220 C 112 186, 130 150, 120 92"
            fill="none"
            strokeWidth="6"
            strokeLinecap="round"
            style={{ stroke: "var(--vu-box-top)" }}
            initial={false}
            animate={grown ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0 }}
            transition={{ duration: t(0.9), ease: "easeOut" }}
          />

          {/* Leaves */}
          <motion.path
            d="M118 176 C 96 160, 74 166, 64 182 C 84 190, 104 188, 118 176 Z"
            style={{ fill: "var(--vu-box-top)", transformOrigin: "118px 176px" }}
            initial={false}
            animate={grown ? { scale: 1, opacity: 1 } : { scale: 0, opacity: 0 }}
            transition={{ duration: t(0.55), delay: t(0.55), ease: "backOut" }}
          />
          <motion.path
            d="M122 146 C 144 128, 168 134, 178 150 C 158 160, 136 158, 122 146 Z"
            style={{ fill: "var(--vu-box-top)", transformOrigin: "122px 146px" }}
            initial={false}
            animate={grown ? { scale: 1, opacity: 1 } : { scale: 0, opacity: 0 }}
            transition={{ duration: t(0.55), delay: t(0.75), ease: "backOut" }}
          />

          {/* Flower */}
          <g transform="translate(120 86)">
            {FLOWER_PETALS.map((angle, index) => (
              <motion.ellipse
                key={angle}
                cx="0"
                cy="-20"
                rx="11"
                ry="20"
                style={{
                  fill: index % 2 === 0 ? "var(--vu-accent)" : "var(--vu-accent-pale)",
                  transformOrigin: "0px 0px",
                }}
                initial={false}
                animate={
                  grown
                    ? { scale: 1, opacity: 1, rotate: angle }
                    : { scale: 0, opacity: 0, rotate: angle - 40 }
                }
                transition={{ duration: t(0.6), delay: t(1.05 + index * 0.06), ease: "backOut" }}
              />
            ))}
            <motion.circle
              r="10"
              style={{ fill: "var(--vu-accent-cream)" }}
              initial={false}
              animate={grown ? { scale: 1 } : { scale: 0 }}
              transition={{ duration: t(0.4), delay: t(1.4), ease: "backOut" }}
            />
          </g>

          {/* Seed — wobbles while waiting, sinks into the soil as it sprouts. */}
          <motion.ellipse
            cx="120"
            cy="216"
            rx="13"
            ry="9"
            style={{ fill: SEED, transformOrigin: "120px 216px" }}
            initial={false}
            animate={
              grown
                ? { y: 8, opacity: 0, rotate: 0 }
                : reduce
                  ? { y: 0, opacity: 1, rotate: -12 }
                  : { y: 0, opacity: 1, rotate: [-14, -6, -14] }
            }
            transition={
              grown
                ? { duration: t(0.5) }
                : { duration: 2.4, repeat: reduce ? 0 : Infinity, ease: "easeInOut" }
            }
          />
          <ellipse cx="116" cy="212" rx="4" ry="2.5" fill="#ffffff" opacity="0.25" />
        </motion.svg>
      </div>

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
          onClick={handleGrow}
          disabled={growing}
          aria-label={copy.introAriaLabel}
          className="mt-2 inline-flex items-center justify-center gap-3 rounded-full bg-gradient-to-b from-[color:var(--vu-accent-pale)] to-[color:var(--vu-accent-warm)] px-9 py-4 font-sans text-xs font-bold uppercase tracking-[0.28em] text-[color:var(--vu-on-accent)] shadow-[0_14px_45px_-15px_rgba(var(--vu-accent-rgb),0.75)] transition duration-300 hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--vu-accent-soft)] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70"
        >
          {growing ? "Tumbuh…" : copy.introButton}
        </button>
      </div>
    </section>
  );
}
