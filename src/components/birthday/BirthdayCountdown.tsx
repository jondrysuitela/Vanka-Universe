"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { motion, useReducedMotion } from "framer-motion";

import { STAR_PATH } from "./storybook/StoryAmbient";
import VariantAmbient, { burstShape } from "./VariantAmbient";
import { CloudShapes } from "./sky/Cloud";
import GlitterBurst from "./GlitterBurst";
import {
  BIRTHDAY_CELEBRATION_MS,
  countdownSecondsUntil,
  formatCountdown,
} from "@/lib/birthday/countdown";
import { experienceCopy, experienceThemeStyle } from "@/lib/birthday/experience-theme";
import { FIRST_THEME_AGE } from "@/lib/birthday/theme-registry";

const FIREWORKS = [
  { x: 16, y: 28, delay: 0.05, color: "#f6d77a" },
  { x: 83, y: 25, delay: 0.35, color: "#f3a6d2" },
  { x: 27, y: 62, delay: 0.7, color: "#a9c8ff" },
  { x: 74, y: 64, delay: 0.95, color: "#fff0c4" },
  { x: 50, y: 18, delay: 1.2, color: "#b6f5cd" },
] as const;

const FIREWORK_PARTICLES = Array.from({ length: 18 }, (_, index) => ({
  angle: (index / 18) * Math.PI * 2,
  distance: 58 + ((index * 37) % 66),
  size: index % 5 === 0 ? 5 : 3,
}));

export default function BirthdayCountdown({
  revealAt,
  now,
  onOpenGift,
  onClose,
  age = FIRST_THEME_AGE,
}: {
  revealAt: number;
  now: number;
  onOpenGift: () => void;
  onClose?: () => void;
  /** Edition age (1–17) being counted down to. Defaults to the first edition. */
  age?: number;
}) {
  const reduce = useReducedMotion();
  const copy = experienceCopy(age);
  // Garden theme (age 2): a flower cake with two candles and petals instead of
  // fireworks. Storybook theme (age 3): a night-blue cake with gold stars and
  // three candles. Sky theme (age 4): a sky-blue cake with little clouds and
  // four candles. Every other age keeps the original cake.
  const variant = copy.variant;
  const garden = variant === "garden";
  const storybook = variant === "storybook";
  const sky = variant === "sky";
  const themed = variant !== "cosmic";
  const candles = garden ? [165, 195] : sky ? [138, 166, 194, 222] : [151, 180, 209];
  const haloTint = themed ? "rgba(var(--vu-accent-pale-rgb),0.12)" : "rgba(139,92,246,0.12)";
  const flashTint = themed ? "rgba(var(--vu-accent-rgb),0.28)" : "rgba(139,92,246,0.28)";
  const [celebrationReady, setCelebrationReady] = useState(false);
  const celebrating = now >= revealAt;
  const seconds = countdownSecondsUntil(revealAt, now);

  useEffect(() => {
    if (!celebrating) return;
    const timer = window.setTimeout(
      () => setCelebrationReady(true),
      reduce ? 0 : BIRTHDAY_CELEBRATION_MS,
    );
    return () => window.clearTimeout(timer);
  }, [celebrating, reduce]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="birthday-countdown-title"
      className="fixed inset-0 z-[200] flex min-h-dvh items-center justify-center overflow-hidden bg-[color:var(--vu-void)] px-5 py-10 text-center"
      style={experienceThemeStyle(age)}
    >
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup preview countdown"
          className="absolute right-5 top-5 z-20 rounded-full border border-white/20 bg-[color:var(--vu-primary)]/80 px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-[color:var(--vu-text)] backdrop-blur-md transition hover:border-[color:var(--vu-accent)]/70 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--vu-accent)]"
        >
          Tutup preview
        </button>
      )}
      <div aria-hidden="true" className="cosmos-sky absolute inset-0" />
      <div aria-hidden="true" className="cosmos-aurora-a absolute -top-32 left-[8%] h-[55vmin] w-[55vmin]" />
      <div aria-hidden="true" className="cosmos-aurora-b absolute right-[4%] top-[30%] h-[45vmin] w-[45vmin]" />
      <div aria-hidden="true" className="cosmos-vignette absolute inset-0" />
      {celebrationReady && <VariantAmbient variant={variant} />}

      <div className="relative z-10 flex w-full max-w-xl flex-col items-center">
        <p className="font-sans text-[0.65rem] font-semibold uppercase tracking-[0.4em] text-[color:var(--vu-accent)] sm:text-xs">
          {copy.title}
        </p>

        <motion.div
          aria-hidden="true"
          className="relative mt-8 w-full max-w-[19rem] sm:max-w-[22rem]"
          animate={reduce ? undefined : { y: [0, -8, 0] }}
          transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
        >
          <motion.div
            className="absolute -inset-10 rounded-full"
            animate={reduce ? undefined : { opacity: [0.28, 0.58, 0.28], scale: [0.92, 1.08, 0.92] }}
            transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
            style={{
              background:
                `radial-gradient(circle, rgba(var(--vu-accent-rgb),0.28) 0%, ${haloTint} 42%, transparent 72%)`,
              filter: "blur(18px)",
            }}
          />
          <svg viewBox="0 0 360 270" className="relative w-full drop-shadow-[0_20px_35px_rgba(0,0,0,0.45)]">
            <defs>
              <linearGradient id="cake-plate" x1="0" x2="1">
                <stop offset="0" stopColor="#b88646" />
                <stop offset="0.5" stopColor="#fff0c4" />
                <stop offset="1" stopColor="#bd8b48" />
              </linearGradient>
              <linearGradient id="cake-icing" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#fff0cf" />
                <stop offset="1" stopColor="#dcae73" />
              </linearGradient>
              {garden ? (
                <>
                  <linearGradient id="cake-base" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" style={{ stopColor: "var(--vu-box-top)" }} />
                    <stop offset="1" style={{ stopColor: "var(--vu-secondary)" }} />
                  </linearGradient>
                  <linearGradient id="cake-top" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" style={{ stopColor: "var(--vu-accent-pale)" }} />
                    <stop offset="1" style={{ stopColor: "var(--vu-accent)" }} />
                  </linearGradient>
                </>
              ) : sky ? (
                <>
                  <linearGradient id="cake-base" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" style={{ stopColor: "var(--vu-secondary)" }} />
                    <stop offset="1" style={{ stopColor: "var(--vu-primary)" }} />
                  </linearGradient>
                  <linearGradient id="cake-top" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" style={{ stopColor: "var(--vu-text)" }} />
                    <stop offset="1" style={{ stopColor: "var(--vu-accent)" }} />
                  </linearGradient>
                </>
              ) : storybook ? (
                <>
                  <linearGradient id="cake-base" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" style={{ stopColor: "var(--vu-secondary)" }} />
                    <stop offset="1" style={{ stopColor: "var(--vu-box-end)" }} />
                  </linearGradient>
                  <linearGradient id="cake-top" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" style={{ stopColor: "var(--vu-box-top)" }} />
                    <stop offset="1" style={{ stopColor: "var(--vu-secondary)" }} />
                  </linearGradient>
                </>
              ) : (
                <>
                  <linearGradient id="cake-base" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#913d70" />
                    <stop offset="1" stopColor="#452454" />
                  </linearGradient>
                  <linearGradient id="cake-top" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor="#f6d6e6" />
                    <stop offset="1" stopColor="#c47b9e" />
                  </linearGradient>
                </>
              )}
              <linearGradient id="candle" x1="0" x2="1">
                <stop offset="0" stopColor="#e6bd69" />
                <stop offset="0.5" stopColor="#fff2c6" />
                <stop offset="1" stopColor="#c88d49" />
              </linearGradient>
              <filter id="flame-glow" x="-200%" y="-200%" width="500%" height="500%">
                <feGaussianBlur stdDeviation="5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            <ellipse cx="180" cy="236" rx="126" ry="16" fill="url(#cake-plate)" opacity="0.94" />
            <ellipse cx="180" cy="229" rx="108" ry="11" fill="#fdf3d8" opacity="0.85" />
            <path d="M80 157h200v49c0 17-17 29-38 29h-124c-21 0-38-12-38-29z" fill="url(#cake-base)" />
            <ellipse cx="180" cy="157" rx="100" ry="25" fill="url(#cake-top)" />
            <path d="M80 158c16 11 25 4 37 13s22 5 32 14 22 5 31-2 19-7 29 0 22 7 32-3 22-11 39-3v-20z" fill="url(#cake-icing)" />
            <path d="M90 191c12 7 20 3 29 10s18 5 27 0 18-5 27 1 20 5 28-1 18-7 27-1 18 5 30-2" fill="none" stroke="#f8d9a0" strokeWidth="4" strokeLinecap="round" opacity="0.82" />
            {garden ? (
              <g data-testid="garden-cake-flowers">
                {[
                  [104, 196],
                  [146, 212],
                  [214, 210],
                  [256, 194],
                ].map(([x, y]) => (
                  <g key={x} transform={`translate(${x} ${y})`}>
                    <ellipse cx="-9" cy="4" rx="7" ry="3" transform="rotate(-25 -9 4)" style={{ fill: "var(--vu-box-top)" }} />
                    {[0, 72, 144, 216, 288].map((angle) => (
                      <ellipse
                        key={angle}
                        cx="0"
                        cy="-5"
                        rx="3.6"
                        ry="5.6"
                        transform={`rotate(${angle})`}
                        style={{ fill: "var(--vu-accent)" }}
                      />
                    ))}
                    <circle r="2.6" style={{ fill: "var(--vu-accent-cream)" }} />
                  </g>
                ))}
              </g>
            ) : sky ? (
              <g data-testid="sky-cake-clouds">
                {[
                  [96, 186, 0.16],
                  [144, 204, 0.12],
                  [200, 202, 0.14],
                  [242, 184, 0.16],
                ].map(([x, y, scale]) => (
                  <g key={x} transform={`translate(${x} ${y}) scale(${scale})`}>
                    <CloudShapes style={{ fill: "var(--vu-text)" }} />
                  </g>
                ))}
              </g>
            ) : storybook ? (
              <g data-testid="story-cake-stars">
                {[
                  [106, 194, 7],
                  [150, 214, 5],
                  [210, 212, 6],
                  [254, 192, 7],
                  [180, 184, 4],
                ].map(([x, y, r]) => (
                  <path
                    key={x}
                    d={STAR_PATH}
                    transform={`translate(${x} ${y}) scale(${r})`}
                    style={{ fill: "var(--vu-accent)" }}
                  />
                ))}
              </g>
            ) : (
              <>
                <circle cx="119" cy="177" r="4" fill="#f4d78e" />
                <circle cx="242" cy="181" r="4" fill="#f4d78e" />
                <circle cx="174" cy="209" r="4" fill="#f4d78e" />
                <circle cx="205" cy="166" r="3" fill="#fff0c4" />
              </>
            )}

            {candles.map((x, index) => (
              <g key={x}>
                <rect x={x - 7} y="105" width="14" height="46" rx="5" fill="url(#candle)" />
                <path d={`M${x} 105v-6`} stroke="#39253b" strokeWidth="2" strokeLinecap="round" />
                {celebrating ? (
                  <g>
                    <motion.path
                      d={`M${x} 97c-10-8 8-13 1-25 15 10 13 20-1 25z`}
                      fill="#e8edf6"
                      opacity="0.55"
                      animate={reduce ? { opacity: 0 } : { y: -17, x: index % 2 ? 4 : -4, opacity: [0.55, 0.35, 0] }}
                      transition={{ duration: 2.2, ease: "easeOut" }}
                    />
                    <motion.circle
                      cx={x}
                      cy="95"
                      r="2"
                      fill="#fff0c4"
                      animate={{ opacity: [0, 0.9, 0], scale: [0.4, 1.5, 0.2] }}
                      transition={{ duration: 0.9, delay: index * 0.18 }}
                    />
                  </g>
                ) : (
                  <motion.path
                    d={`M${x} 97c-11-10 8-16 1-29 16 11 13 22-1 29z`}
                    fill="#ffd36e"
                    filter="url(#flame-glow)"
                    animate={reduce ? undefined : { scale: [0.9, 1.08, 0.94], rotate: [-4, 4, -2] }}
                    style={{ transformOrigin: `${x}px 96px` }}
                    transition={{ duration: 0.8 + index * 0.12, repeat: Infinity, ease: "easeInOut" }}
                  />
                )}
              </g>
            ))}
          </svg>
        </motion.div>

        <motion.div
          key={celebrating ? "celebrating" : "countdown"}
          initial={reduce ? { opacity: 1 } : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: reduce ? 0 : 0.7, ease: "easeOut" }}
          className="mt-5 flex flex-col items-center"
          aria-live="polite"
        >
          <h1
            id="birthday-countdown-title"
            className="font-display text-2xl text-[color:var(--vu-text)] sm:text-4xl"
          >
            {celebrating ? "Jam dua belas tepat!" : "Menuju ulang tahun Vanka"}
          </h1>
          <p className="mt-3 font-serif text-sm text-white/70 sm:text-base">
            {celebrating
              ? "Lilin padam. Semesta menyala untukmu."
              : "Sebuah semesta kecil sedang menunggu untuk dibuka."}
          </p>
          {!celebrating ? (
            <motion.p
              key={seconds}
              className="mt-5 font-display text-5xl tabular-nums text-[color:var(--vu-accent-glow)] sm:text-6xl"
              initial={reduce ? undefined : { opacity: 0.6, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.25 }}
            >
              {formatCountdown(seconds)}
            </motion.p>
          ) : (
            <p className="mt-5 font-sans text-[0.65rem] font-semibold uppercase tracking-[0.35em] text-[color:var(--vu-accent-glow)] sm:text-xs">
              27 Oktober · 00.00 WIT
            </p>
          )}
        </motion.div>

        {celebrating && (
          <>
            <motion.div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-[1]"
              initial={{ opacity: 0 }}
              animate={
                reduce
                  ? { opacity: 0.16 }
                  : { opacity: [0, 0.78, 0.12, 0.48, 0.08, 0.3, 0] }
              }
              transition={{ duration: 3.6, ease: "easeOut" }}
              style={{
                background:
                  `radial-gradient(ellipse at 50% 42%, rgba(255,248,220,0.9) 0%, rgba(var(--vu-accent-glow-rgb),0.38) 18%, ${flashTint} 42%, rgba(var(--vu-void-rgb),0) 76%)`,
              }}
            />
            {!reduce &&
              FIREWORKS.map((firework, burstIndex) => (
                <div
                  key={`${firework.x}-${firework.y}`}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 z-[2] overflow-hidden"
                >
                  <motion.div
                    className="absolute h-2 w-2 rounded-full"
                    style={{
                      left: `${firework.x}%`,
                      top: `${firework.y}%`,
                      backgroundColor: firework.color,
                      boxShadow: `0 0 22px 8px ${firework.color}`,
                    }}
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: [0, 1.8, 0.1], opacity: [0, 1, 0] }}
                    transition={{
                      duration: 1.15,
                      delay: firework.delay,
                      ease: "easeOut",
                    }}
                  />
                  <motion.div
                    className="absolute h-4 w-4 rounded-full border-2"
                    style={{
                      left: `${firework.x}%`,
                      top: `${firework.y}%`,
                      borderColor: firework.color,
                      boxShadow: `0 0 26px ${firework.color}`,
                    }}
                    initial={{ x: -8, y: -8, scale: 0, opacity: 0 }}
                    animate={{
                      x: -8,
                      y: -8,
                      scale: [0.1, 7, 12],
                      opacity: [0, 0.9, 0],
                    }}
                    transition={{
                      duration: 1.5,
                      delay: firework.delay,
                      ease: "easeOut",
                    }}
                  />
                  {FIREWORK_PARTICLES.map((particle, index) => {
                    // CSS `vu-burst` keyframes (compositor-only) with a gradient
                    // glow, instead of a framer-motion spark with a box-shadow.
                    const x = Math.cos(particle.angle) * particle.distance;
                    const y = Math.sin(particle.angle) * particle.distance;
                    const glow = particle.size * 3;
                    const style = {
                      "--x1": `${(x * 0.6).toFixed(1)}px`,
                      "--y1": `${(y * 0.6).toFixed(1)}px`,
                      "--x2": `${x.toFixed(1)}px`,
                      "--y2": `${y.toFixed(1)}px`,
                      "--x3": `${x.toFixed(1)}px`,
                      "--y3": `${y.toFixed(1)}px`,
                      "--s0": 0.2,
                      "--s1": 1.2,
                      "--s2": 0.7,
                      "--s3": 0.1,
                      "--o2": 0.6,
                      left: `${firework.x}%`,
                      top: `${firework.y}%`,
                      width: glow,
                      height: glow,
                      marginLeft: -glow / 2,
                      marginTop: -glow / 2,
                      backgroundImage: `radial-gradient(circle, ${firework.color} 0%, ${firework.color} 28%, transparent 70%)`,
                      animation: `vu-burst ${(1.35 + (index % 4) * 0.12).toFixed(2)}s ease-out ${(firework.delay + (index % 3) * 0.025).toFixed(3)}s both`,
                    } as CSSProperties;
                    return <span key={index} className="vu-anim absolute rounded-full" style={style} />;
                  })}
                  {burstIndex === 0 && (
                    <span className="sr-only">Kembang api merayakan ulang tahun Vanka</span>
                  )}
                </div>
              ))}
            <GlitterBurst active durationMs={BIRTHDAY_CELEBRATION_MS} seed={0x27102026} count={150} shape={garden ? "spark" : burstShape(variant)} />
            <motion.div
              key="midnight-celebration-title"
              initial={reduce ? { opacity: 1 } : { opacity: 0, y: 24, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ delay: reduce ? 0 : 0.35, duration: reduce ? 0 : 1.05, ease: "easeOut" }}
              className="relative z-10 mt-6 flex flex-col items-center"
            >
              <p className="mb-3 rounded-full border border-[color:var(--vu-accent-glow)]/45 bg-[color:var(--vu-primary)]/65 px-4 py-1.5 font-sans text-[0.58rem] font-bold uppercase tracking-[0.38em] text-[color:var(--vu-accent-glow)] shadow-[0_0_28px_-8px_rgba(var(--vu-accent-glow-rgb),0.8)] sm:text-[0.68rem]">
                {copy.countdownBadge}
              </p>
              <h2 className="bg-gradient-to-b from-white via-[color:var(--vu-accent-cream)] to-[color:var(--vu-accent)] bg-clip-text font-display text-3xl leading-tight text-transparent drop-shadow-[0_0_28px_rgba(var(--vu-accent-glow-rgb),0.55)] sm:text-5xl">
                Selamat Ulang Tahun,
                <span className="mt-1 block text-4xl sm:text-6xl">Vanka ✨</span>
              </h2>
              <p className="mt-4 max-w-md font-serif text-sm leading-relaxed text-white/85 sm:text-base">
                {copy.celebrationLine}
              </p>
            </motion.div>
            {celebrationReady && (
              <motion.button
                type="button"
                onClick={onOpenGift}
                initial={reduce ? { opacity: 1 } : { opacity: 0, y: 22, scale: 0.92 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: reduce ? 0 : 0.75, ease: "easeOut" }}
                className="relative z-10 mt-7 inline-flex items-center justify-center gap-3 rounded-full border border-[color:var(--vu-accent-cream)]/80 bg-gradient-to-b from-white via-[color:var(--vu-accent-glow)] to-[#bd8b48] px-10 py-4 font-sans text-xs font-bold uppercase tracking-[0.24em] text-[#241809] shadow-[0_0_70px_-10px_rgba(var(--vu-accent-glow-rgb),1)] transition hover:scale-[1.04] hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--vu-text)] sm:text-sm"
              >
                <span aria-hidden="true">✦</span>
                Buka Kado Vanka
                <span aria-hidden="true">✦</span>
              </motion.button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
