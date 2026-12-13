"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import CosmicBackdrop from "@/components/CosmicBackdrop";
import BirthdayOverlay from "@/components/birthday/BirthdayOverlay";
import BirthdayCountdown from "@/components/birthday/BirthdayCountdown";
import { latestRevealedCycle } from "@/lib/birthday/cycle";
import { experienceThemeStyle } from "@/lib/birthday/experience-theme";
import {
  BIRTHDAY_COUNTDOWN_SECONDS,
  countdownRefreshDelay,
} from "@/lib/birthday/countdown";
import {
  FIRST_EXPERIENCE_OPEN_LABEL,
  birthdayDayCycle,
  countdownCycle,
  publicExperiencePhase,
  type PublicExperiencePhase,
} from "@/lib/birthday/experience-open";
import type { BirthdayCycle } from "@/lib/birthday/cycle";

type Chapter = {
  eyebrow: string;
  title: string;
  body: string;
  cta: string;
  href: string;
  /** Private archive chapter: adds the lock glyph and a "Dilindungi PIN" badge. */
  locked: boolean;
  /**
   * The Vanka Experience chapter is CLOSED until its reveal date: before then
   * the card does not navigate, it only says when the experience opens.
   */
  gated: boolean;
  /**
   * Per-card glow. A thin coloured shadow at rest that intensifies on
   * hover/focus. Pure box-shadow — no extra elements, no layout impact.
   */
  glow: string;
};

/**
 * Lock glyph drawn in the same cosmic-gold language as the rest of the page.
 * Decorative only (`aria-hidden`); it explains that the archive is protected,
 * it is NOT a session/PIN state.
 */
function LockGlyph({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <rect x="4.5" y="10.5" width="15" height="10" rx="2.5" />
      <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
      <circle cx="12" cy="15.5" r="1.3" fill="currentColor" stroke="none" />
    </svg>
  );
}

const CHAPTERS: readonly Chapter[] = [
  {
    eyebrow: "Bab Satu · 27 Oktober 2026",
    title: "Pengalaman Ulang Tahun",
    body: "Perjalanan ulang tahun yang dibuat untuk Vanka — dengan surat, musik, dan kejutan kecil di setiap adegannya. Dibuka tepat di hari ulang tahunnya.",
    cta: "Buka Pengalaman Ulang Tahun",
    href: "/birthday-experience",
    locked: false,
    gated: true,
    glow: "shadow-[0_0_26px_-14px_rgba(139,92,246,0.6)] hover:shadow-[0_0_48px_-10px_rgba(139,92,246,0.75)] focus-visible:shadow-[0_0_48px_-10px_rgba(139,92,246,0.75)]",
  },
  {
    eyebrow: "Bab Dua · Satu bab setiap tahun",
    title: "Arsip Kenangan",
    body: "Setiap ulang tahun Vanka disimpan tahun demi tahun, dan bisa diputar ulang dengan tema dan musiknya masing-masing setelah harinya lewat.",
    cta: "Kunjungi Arsip Kenangan",
    href: "/memory-archive",
    locked: false,
    gated: false,
    glow: "shadow-[0_0_26px_-14px_rgba(96,165,250,0.6)] hover:shadow-[0_0_48px_-10px_rgba(96,165,250,0.75)] focus-visible:shadow-[0_0_48px_-10px_rgba(96,165,250,0.75)]",
  },
  {
    eyebrow: "Bab Tiga · Khusus untuk Vanka",
    title: "Arsip Privat",
    body: "Ruang kenangan pribadi yang dikunci dengan PIN. Isinya disimpan untuk Vanka, untuk ia buka sendiri ketika sudah besar nanti.",
    cta: "Buka Arsip Privat",
    href: "/arsip-ibu",
    locked: true,
    gated: false,
    glow: "shadow-[0_0_26px_-14px_rgba(233,198,124,0.65)] hover:shadow-[0_0_48px_-10px_rgba(233,198,124,0.8)] focus-visible:shadow-[0_0_48px_-10px_rgba(233,198,124,0.8)]",
  },
];

/** "What is this?" — three plain answers for family and friends. */
const ABOUT_POINTS = [
  {
    icon: "✦",
    title: "Dibuat untuk Vanka",
    body: "Semua yang ada di sini dikumpulkan untuk satu orang: Vanka.",
  },
  {
    icon: "☾",
    title: "Bertambah setiap 27 Oktober",
    body: "Setiap ulang tahunnya, satu bab baru terbuka dengan tema dan musiknya sendiri. Setelah harinya lewat, bab itu disimpan di Arsip Kenangan.",
  },
  {
    icon: "⚿",
    title: "Sebagian dijaga untuk nanti",
    body: "Arsip Privat dikunci dengan PIN. Isinya menunggu sampai Vanka cukup besar untuk membukanya sendiri.",
  },
] as const;

/** Copy shown on the closed experience card / announcement. */
const GATED_BADGE = `Terbuka ${FIRST_EXPERIENCE_OPEN_LABEL}`;
const GATED_NOTICE = `Vanka Experience akan terbuka pada ${FIRST_EXPERIENCE_OPEN_LABEL}. Sampai saat itu, ceritanya masih dijaga.`;
/** Badge on the card on the birthday itself, when the overlay can be re-opened. */
const OPEN_BADGE = "Hari ini · Ulang tahun Vanka";

export default function Home() {
  const reducedMotion = useReducedMotion();
  /**
   * Which public phase the visitor is in — `null` until the browser clock has
   * been read in an effect (the server has no visitor clock, so checking the
   * date during SSR would mismatch on hydration). Until then the closed card is
   * shown, which is also the correct state for every visitor before 27 October.
   */
  const [phase, setPhase] = useState<PublicExperiencePhase | null>(null);
  /**
   * The newest birthday already revealed, for the hero badge ("Second Orbit ·
   * Live" and that edition's colours). Read from the browser clock in an
   * effect, like `phase`; the first birthday is shown until then.
   */
  const [liveAge, setLiveAge] = useState(1);
  /**
   * The cycle being celebrated TODAY (only on the birthday itself), and whether
   * its overlay is currently open. Keeping them apart is what lets a visitor
   * close the overlay and re-open it from the chapter card later that day.
   */
  const [todayCycle, setTodayCycle] = useState<BirthdayCycle | null>(null);
  const [overlayOpen, setOverlayOpen] = useState(false);
  const [showGateNotice, setShowGateNotice] = useState(false);
  const [countdownNow, setCountdownNow] = useState<number | null>(null);
  const [countdownStarted, setCountdownStarted] = useState(false);
  const [countdownDismissed, setCountdownDismissed] = useState(false);
  const [openExperienceFromCountdown, setOpenExperienceFromCountdown] = useState(false);
  /** The birthday the countdown is about: today's, else the next one to come. */
  const [countdownTarget, setCountdownTarget] = useState<BirthdayCycle | null>(null);

  useEffect(() => {
    const target = countdownCycle(new Date());
    if (target === null) return;
    const revealAt = target.revealAt.getTime();

    let timer: number | null = null;
    let initial = true;
    let countdownWasEntered = false;

    const update = () => {
      if (timer !== null) {
        window.clearTimeout(timer);
        timer = null;
      }
      if (document.visibilityState === "hidden") return;

      const now = new Date();
      const nowMs = now.getTime();
      const celebrating = birthdayDayCycle(now);
      const remaining = revealAt - nowMs;

      setCountdownTarget(target);
      setCountdownNow(nowMs);
      setPhase(publicExperiencePhase(now));
      setLiveAge(latestRevealedCycle(now)?.age ?? 1);
      setTodayCycle(celebrating);
      if (initial) {
        // Keep the existing direct-open behaviour for visitors arriving on
        // the birthday, while letting people who watched the countdown choose
        // when to enter the experience.
        setOverlayOpen(celebrating !== null);
        initial = false;
      }

      if (remaining > 0) {
        if (remaining <= BIRTHDAY_COUNTDOWN_SECONDS * 1000) {
          countdownWasEntered = true;
          setCountdownStarted(true);
        }
        timer = window.setTimeout(update, countdownRefreshDelay(revealAt, nowMs));
      } else if (celebrating) {
        if (countdownWasEntered && celebrating.year === target.year) {
          setCountdownStarted(true);
        }
        timer = window.setTimeout(
          update,
          Math.max(100, celebrating.uploadEnd.getTime() - nowMs),
        );
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") update();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    update();
    return () => {
      document.removeEventListener("visibilitychange", onVisibilityChange);
      if (timer !== null) window.clearTimeout(timer);
    };
  }, []);

  const revealAt = countdownTarget?.revealAt.getTime() ?? null;
  const countdownVisible =
    countdownStarted &&
    !countdownDismissed &&
    countdownNow !== null &&
    revealAt !== null &&
    (countdownNow < revealAt || todayCycle?.year === countdownTarget?.year);
  const experienceCycle =
    todayCycle ?? (countdownStarted || overlayOpen ? countdownTarget : null);

  // Close the announcement with Escape, like any other dialog.
  useEffect(() => {
    if (!showGateNotice) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setShowGateNotice(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [showGateNotice]);

  const scrollToSection = (id: string) => {
    const target = document.getElementById(id);
    if (!target) return;
    target.scrollIntoView({
      behavior: reducedMotion ? "auto" : "smooth",
      block: "start",
    });
  };

  const reveal = {
    initial: reducedMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 32 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, amount: 0.15 },
  };

  return (
    <main className="relative min-h-dvh">
      <CosmicBackdrop />

      {/* ---------------------------------------------- hero */}
      <section
        id="top"
        className="relative flex min-h-dvh flex-col items-center justify-center px-6 py-28 text-center sm:px-10"
      >
        <div
          aria-hidden="true"
          className="gradient-aurora pointer-events-none absolute inset-0 opacity-60"
        />

        <motion.div
          className="relative z-10 flex w-full max-w-4xl flex-col items-center gap-8"
          initial={reducedMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: 26 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, ease: "easeOut", delay: 0.1 }}
        >
          <span
            data-testid="hero-orbit-badge"
            style={experienceThemeStyle(liveAge)}
            className="rounded-full border border-[color:var(--vu-accent)]/45 bg-[color:var(--vu-primary)]/70 px-5 py-2 font-sans text-[0.68rem] font-medium uppercase tracking-[0.4em] text-[color:var(--vu-accent-soft)] backdrop-blur-md"
          >
            Orbit ke-{liveAge} · Live
          </span>

          <h1 className="gold-glow bg-gradient-to-b from-[#fdf3d8] via-[#eecb8b] to-[#c99b53] bg-clip-text font-display text-5xl leading-[1.05] text-transparent sm:text-7xl lg:text-8xl">
            Vanka Universe
          </h1>

          <p className="max-w-2xl font-serif text-xl text-white/90 sm:text-2xl lg:text-3xl">
            Semesta kenangan yang dibuat khusus untuk Vanka.
          </p>

          <p className="max-w-2xl font-sans text-base leading-relaxed text-white/70 sm:text-lg">
            Di sini setiap ulang tahunnya dirayakan, kenangannya disimpan dari tahun ke
            tahun, dan sebuah arsip pribadi dijaga sampai ia cukup besar untuk membukanya
            sendiri.
          </p>

          <div className="mt-4 flex w-full flex-col items-center gap-4 sm:w-auto sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={() => scrollToSection("chapters")}
              className="inline-flex w-full items-center justify-center gap-3 rounded-full bg-gradient-to-b from-[#f7e6bb] to-[#d8ab5e] px-8 py-4 font-sans text-xs font-bold uppercase tracking-[0.28em] text-[#20160a] shadow-[0_14px_45px_-15px_rgba(233,198,124,0.75)] transition duration-300 hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f6e3b2] active:scale-[0.98] sm:w-auto"
            >
              Lihat isinya
            </button>
            <button
              type="button"
              onClick={() => scrollToSection("story")}
              className="inline-flex w-full items-center justify-center gap-3 rounded-full border border-white/25 px-8 py-4 font-sans text-xs font-semibold uppercase tracking-[0.28em] text-white/80 transition duration-300 hover:border-[#e9c67c] hover:text-[#f6e3b2] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#e9c67c] sm:w-auto"
            >
              Apa ini?
            </button>
          </div>
        </motion.div>

        <div
          aria-hidden="true"
          className="absolute bottom-8 left-1/2 h-14 w-px -translate-x-1/2 bg-gradient-to-b from-transparent via-[#e9c67c]/70 to-transparent"
        />
      </section>

      {/* ---------------------------------------------- story */}
      <section id="story" className="relative px-6 py-24 sm:px-10 sm:py-32">
        <motion.div
          className="mx-auto grid max-w-6xl items-start gap-12 lg:grid-cols-[1.5fr_1fr] lg:gap-16"
          initial={reveal.initial}
          whileInView={reveal.whileInView}
          viewport={reveal.viewport}
          transition={{ duration: 0.8, ease: "easeOut" }}
        >
          <div className="flex flex-col gap-6">
            <p className="font-sans text-[0.7rem] font-semibold uppercase tracking-[0.45em] text-[#e9c67c]">
              Apa itu Vanka Universe?
            </p>
            <h2 className="text-shadow-lg font-display text-3xl text-[#f6e3b2] sm:text-4xl lg:text-5xl">
              Sebuah hadiah yang tumbuh bersama Vanka
            </h2>
            <p className="font-serif text-lg leading-relaxed text-white/75 sm:text-xl">
              Vanka Universe adalah situs pribadi yang dibuat khusus untuk Vanka. Isinya
              cerita, foto, video, dan lagu yang dikumpulkan untuknya — supaya suatu hari ia
              bisa menjelajahinya dan tahu betapa ia dicintai sejak awal.
            </p>

            <ul className="mt-2 flex flex-col gap-4">
              {ABOUT_POINTS.map((point) => (
                <li
                  key={point.title}
                  className="flex gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-sm"
                >
                  <span
                    aria-hidden="true"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#e9c67c]/40 bg-[#0b1226]/70 text-lg text-[#f6e3b2]"
                  >
                    {point.icon}
                  </span>
                  <div className="flex flex-col gap-1">
                    <p className="font-sans text-sm font-semibold uppercase tracking-[0.18em] text-[#f6e3b2]">
                      {point.title}
                    </p>
                    <p className="font-sans text-sm leading-relaxed text-white/70 sm:text-base">
                      {point.body}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <aside className="backdrop-blur-glass rounded-3xl p-8 sm:p-10">
            <p className="text-shadow font-script text-3xl leading-snug text-[#f0d9a4]">
              {"“Di setiap bab hidupmu, cinta ini akan selalu ada di sini.”"}
            </p>
            <div className="cosmos-divider my-7 h-px w-full" />
            <p className="font-sans text-[0.7rem] uppercase tracking-[0.4em] text-white/55">
              Ulang tahun pertama
            </p>
            <p className="mt-2 font-display text-3xl text-[#f6e3b2] sm:text-4xl">
              27 Oktober 2026
            </p>
            <p className="mt-4 font-sans text-sm leading-relaxed text-white/65">
              Hari bab pertama dibuka. Setelah itu, setiap 27 Oktober menambah satu bab
              baru ke semesta ini.
            </p>
          </aside>
        </motion.div>
      </section>

      {/* ---------------------------------------------- chapters */}
      <section id="chapters" className="relative px-6 py-24 sm:px-10 sm:py-32">
        <motion.div
          className="mx-auto max-w-6xl"
          initial={reveal.initial}
          whileInView={reveal.whileInView}
          viewport={reveal.viewport}
          transition={{ duration: 0.8, ease: "easeOut" }}
        >
          <div className="mx-auto flex max-w-2xl flex-col items-center gap-5 text-center">
            <p className="font-sans text-[0.7rem] font-semibold uppercase tracking-[0.45em] text-[#e9c67c]">
              Isinya
            </p>
            <h2 className="text-shadow-lg font-display text-3xl text-[#f6e3b2] sm:text-4xl lg:text-5xl">
              Tiga bagian, satu semesta
            </h2>
            <p className="font-serif text-lg leading-relaxed text-white/70">
              Satu untuk merayakan, satu untuk menyimpan, dan satu dijaga untuk nanti. Setiap
              kartu menunjukkan apakah bagian itu sudah bisa dibuka.
            </p>
          </div>

          <div className="mt-14 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {CHAPTERS.map((chapter) => {
              // The Vanka Experience card has three states:
              //  - closed     → before the birthday: a button that only says when
              //                 it opens (also what SSR/first paint shows).
              //  - openable   → on the birthday itself: clicking re-opens the
              //                 same overlay in place.
              //  - plain link → from the next day on (and every other chapter).
              const closed = chapter.gated && (phase === null || phase === "before");
              const openable = chapter.gated && phase === "birthday";
              const cardClass = `group backdrop-blur-glass flex h-full flex-col gap-5 rounded-3xl p-8 text-left transition duration-300 motion-reduce:transition-none hover:-translate-y-1.5 hover:border-[#e9c67c]/60 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#e9c67c] sm:p-10 ${chapter.glow}`;

              const content = (
                <>
                  <span className="font-sans text-[0.65rem] uppercase tracking-[0.35em] text-[#e9c67c]">
                    {chapter.eyebrow}
                  </span>
                  <div className="flex items-center gap-3">
                    {(chapter.locked || closed) && (
                      <LockGlyph className="h-6 w-6 shrink-0 text-[#e9c67c]" />
                    )}
                    <h3 className="font-display text-2xl text-[#f6e3b2] sm:text-3xl">
                      {chapter.title}
                    </h3>
                  </div>
                  <p className="font-serif leading-relaxed text-white/75">
                    {chapter.body}
                  </p>
                  {chapter.locked && (
                    <span className="inline-flex w-fit items-center rounded-full border border-[#e9c67c]/45 bg-[#0b1226]/70 px-3 py-1 font-sans text-[0.6rem] font-semibold uppercase tracking-[0.28em] text-[#f6e3b2]">
                      Dilindungi PIN
                    </span>
                  )}
                  {closed && (
                    <span className="inline-flex w-fit items-center rounded-full border border-[#e9c67c]/45 bg-[#0b1226]/70 px-3 py-1 font-sans text-[0.6rem] font-semibold uppercase tracking-[0.28em] text-[#f6e3b2]">
                      {GATED_BADGE}
                    </span>
                  )}
                  {openable && (
                    <span className="inline-flex w-fit items-center rounded-full border border-[#e9c67c]/45 bg-[#0b1226]/70 px-3 py-1 font-sans text-[0.6rem] font-semibold uppercase tracking-[0.28em] text-[#f6e3b2]">
                      {OPEN_BADGE}
                    </span>
                  )}
                  <span className="mt-auto flex items-center gap-2 font-sans text-xs font-bold uppercase tracking-[0.22em] text-white/85 transition group-hover:text-[#f6e3b2]">
                    {closed
                      ? "Lihat tanggal terbuka"
                      : openable
                        ? "Putar Vanka Experience"
                        : chapter.cta}
                    <span
                      aria-hidden="true"
                      className="transition duration-300 group-hover:translate-x-1"
                    >
                      →
                    </span>
                  </span>
                </>
              );

              if (closed) {
                return (
                  <button
                    key={chapter.href}
                    type="button"
                    onClick={() => setShowGateNotice(true)}
                    aria-haspopup="dialog"
                    className={cardClass}
                  >
                    {content}
                  </button>
                );
              }

              if (openable) {
                return (
                  <button
                    key={chapter.href}
                    type="button"
                    onClick={() => setOverlayOpen(true)}
                    aria-haspopup="dialog"
                    className={cardClass}
                  >
                    {content}
                  </button>
                );
              }

              return (
                <Link key={chapter.href} href={chapter.href} className={cardClass}>
                  {content}
                </Link>
              );
            })}
          </div>
        </motion.div>
      </section>

      {/* ---------------------------------------------- closing */}
      <section
        id="closing"
        className="relative px-6 pb-28 pt-24 text-center sm:px-10"
      >
        <motion.div
          className="mx-auto flex max-w-3xl flex-col items-center gap-7"
          initial={reveal.initial}
          whileInView={reveal.whileInView}
          viewport={reveal.viewport}
          transition={{ duration: 0.8, ease: "easeOut" }}
        >
          <div aria-hidden="true" className="cosmos-divider h-px w-40" />

          <p className="font-sans text-[0.7rem] font-semibold uppercase tracking-[0.45em] text-[#e9c67c]">
            Sampai bab berikutnya
          </p>

          <h2 className="text-shadow-lg font-display text-3xl text-[#f6e3b2] sm:text-4xl lg:text-5xl">
            Semesta ini terus bertambah, setahun demi setahun
          </h2>

          <p className="text-shadow font-script text-2xl text-[#f0d9a4] sm:text-3xl">
            {"Di setiap bab hidupmu, cinta ini akan selalu ada di sini."}
          </p>

          <p className="font-display text-lg text-white/70 sm:text-xl">
            Bab pertama · 27 Oktober 2026
          </p>

          <button
            type="button"
            onClick={() => scrollToSection("top")}
            className="mt-2 inline-flex items-center justify-center gap-3 rounded-full border border-white/25 px-8 py-4 font-sans text-xs font-semibold uppercase tracking-[0.28em] text-white/80 transition duration-300 hover:border-[#e9c67c] hover:text-[#f6e3b2] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#e9c67c]"
          >
            <span aria-hidden="true">↑</span>
            Kembali ke atas
          </button>

          <p className="mt-6 font-sans text-[0.65rem] uppercase tracking-[0.35em] text-white/40">
            Vanka Universe · Dibuat dengan cinta untuk Vanka
          </p>
        </motion.div>
      </section>

      {/*
        Announcement for a closed chapter. It replaces navigation entirely: a
        public visitor cannot open the experience before its reveal date, and
        this is where they learn when it opens.
      */}
      {showGateNotice && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center px-6">
          <div
            className="absolute inset-0 bg-black/60"
            onClick={() => setShowGateNotice(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="gate-title"
            aria-describedby="gate-desc"
            className="backdrop-blur-glass relative w-full max-w-md rounded-3xl border border-[#e9c67c]/30 p-8 text-center"
          >
            <p className="font-sans text-[0.65rem] font-semibold uppercase tracking-[0.4em] text-[#e9c67c]">
              Bab Satu
            </p>
            <h2
              id="gate-title"
              className="text-shadow-lg mt-3 font-display text-2xl text-[#f6e3b2] sm:text-3xl"
            >
              {FIRST_EXPERIENCE_OPEN_LABEL}
            </h2>
            <p id="gate-desc" className="mt-4 font-serif leading-relaxed text-white/75">
              {GATED_NOTICE}
            </p>
            <button
              type="button"
              onClick={() => setShowGateNotice(false)}
              className="mt-7 inline-flex items-center justify-center rounded-full bg-gradient-to-b from-[#f7e6bb] to-[#d8ab5e] px-8 py-3.5 font-sans text-xs font-bold uppercase tracking-[0.28em] text-[#20160a] transition duration-300 hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f6e3b2]"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}

      {countdownVisible && revealAt !== null && countdownNow !== null && (
        <BirthdayCountdown
          revealAt={revealAt}
          now={countdownNow}
          age={countdownTarget?.age}
          onOpenGift={() => {
            setCountdownDismissed(true);
            setOpenExperienceFromCountdown(true);
            setOverlayOpen(true);
          }}
        />
      )}

      {/*
        On the birthday ITSELF the experience covers the landing page. It is the
        same player as the Memory Archive replay, only rendered full-screen over
        the dashboard. Closing it reveals the dashboard; the chapter card can
        re-open it for the rest of the day.
      */}
      {experienceCycle !== null && (overlayOpen || countdownStarted) && (
        <div hidden={!overlayOpen}>
          <BirthdayOverlay
            editionAge={experienceCycle.age}
            editionYear={experienceCycle.year}
            autoStartMusic={
              experienceCycle.year === countdownTarget?.year &&
              countdownNow !== null &&
              countdownNow >= experienceCycle.revealAt.getTime()
            }
            autoOpenGift={openExperienceFromCountdown}
            onClose={() => {
              setOpenExperienceFromCountdown(false);
              setOverlayOpen(false);
            }}
          />
        </div>
      )}
    </main>
  );
}
