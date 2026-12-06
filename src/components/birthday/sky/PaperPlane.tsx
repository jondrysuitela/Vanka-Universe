"use client";

import { motion } from "framer-motion";

import Cloud from "./Cloud";

/**
 * Sky "envelope" (age 4): the letter is a light paper plane resting on a
 * small cloud. Opening it sends the plane up in a little loop and lets it
 * unfold into a sheet of paper; `LetterScene` then shows the letter itself.
 *
 * Purely decorative (`aria-hidden`); the open button lives in `LetterScene`.
 */
export default function PaperPlane({ opening, reduce }: { opening: boolean; reduce: boolean }) {
  const t = (seconds: number) => (reduce ? 0 : seconds);

  return (
    <div aria-hidden="true" data-testid="sky-paper-plane" className="relative h-44 w-72 sm:h-52 sm:w-80">
      {/* The cloud it rests on. */}
      <motion.div
        className="absolute inset-x-6 bottom-0"
        animate={reduce ? undefined : { y: [0, -6, 0] }}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
      >
        <Cloud className="h-auto w-full" />
      </motion.div>

      {/* The plane: loops up and away when opened. */}
      <motion.svg
        viewBox="0 0 120 70"
        className="absolute left-[22%] top-[14%] w-40 drop-shadow-[0_10px_14px_rgba(0,0,0,0.35)] sm:w-44"
        initial={false}
        animate={
          opening
            ? reduce
              ? { opacity: 0 }
              : { x: [0, 40, 110, 160], y: [0, -50, -30, -110], rotate: [0, -25, 20, -10], opacity: [1, 1, 1, 0] }
            : reduce
              ? { y: 0 }
              : { y: [0, -5, 0], rotate: [-2, 2, -2] }
        }
        transition={
          opening
            ? { duration: t(0.9), ease: "easeInOut" }
            : { duration: 2.6, repeat: Infinity, ease: "easeInOut" }
        }
      >
        <path d="M4 38 L116 6 L52 46 Z" style={{ fill: "var(--vu-text)" }} />
        <path d="M52 46 L116 6 L62 64 Z" style={{ fill: "var(--vu-accent-pale)" }} />
        <path d="M52 46 L58 58 L62 64" fill="none" style={{ stroke: "var(--vu-accent-deep)" }} strokeOpacity="0.5" strokeWidth="1.5" />
        <path d="M4 38 L52 46" style={{ stroke: "var(--vu-accent-deep)" }} strokeOpacity="0.35" strokeWidth="1.2" />
      </motion.svg>

      {/* The sheet it unfolds into. */}
      <motion.div
        className="absolute left-1/2 top-[6%] h-[64%] w-[46%] -translate-x-1/2 rounded-md bg-[color:var(--vu-text)] shadow-[0_18px_30px_-14px_rgba(0,0,0,0.6)]"
        style={{ transformOrigin: "50% 100%" }}
        initial={false}
        animate={opening ? { scaleY: 1, opacity: 1 } : { scaleY: 0, opacity: 0 }}
        transition={{ duration: t(0.45), delay: t(0.6), ease: "backOut" }}
      >
        <div className="flex h-full flex-col justify-center gap-2 px-4">
          {[80, 92, 70, 86].map((width) => (
            <span key={width} className="h-1 rounded-full bg-[color:var(--vu-primary)]/20" style={{ width: `${width}%` }} />
          ))}
        </div>
      </motion.div>
    </div>
  );
}
