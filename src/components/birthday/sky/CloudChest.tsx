"use client";

import { motion } from "framer-motion";

import Cloud from "./Cloud";

/**
 * Sky "memory box" (age 4): a big, puffy cloud with memories hidden inside.
 * Opening it parts the cloud in two — the halves drift apart — and light and
 * a few little photo cards float out; `MemoryBox` then shows the gallery.
 *
 * Purely decorative (`aria-hidden`); the open button lives in `MemoryBox`.
 */
const CARDS = [
  { x: -70, y: -60, rotate: -14 },
  { x: 0, y: -84, rotate: 4 },
  { x: 70, y: -58, rotate: 12 },
];

export default function CloudChest({ opening, reduce }: { opening: boolean; reduce: boolean }) {
  const t = (seconds: number) => (reduce ? 0 : seconds);

  return (
    <div aria-hidden="true" data-testid="sky-cloud-chest" className="relative h-48 w-72 sm:h-56 sm:w-80">
      {/* Light inside the cloud. */}
      <motion.div
        className="pointer-events-none absolute left-1/2 top-1/2 h-[200%] w-[160%] -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{
          backgroundImage:
            "radial-gradient(circle, rgba(var(--vu-text-rgb),0.85) 0%, rgba(var(--vu-accent-rgb),0.3) 36%, rgba(var(--vu-accent-rgb),0) 66%)",
        }}
        initial={false}
        animate={opening ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.4 }}
        transition={{ duration: t(0.8), delay: t(0.2), ease: "easeOut" }}
      />

      {/* Little photo cards floating out. */}
      {CARDS.map((card, index) => (
        <motion.span
          key={card.x}
          className="absolute left-1/2 top-[40%] -ml-6 h-14 w-12 rounded-sm border-4 border-b-[10px] border-[color:var(--vu-text)] bg-[color:var(--vu-secondary)] shadow-[0_8px_16px_-8px_rgba(0,0,0,0.6)]"
          initial={false}
          animate={
            opening
              ? { x: card.x, y: card.y, rotate: card.rotate, opacity: 1, scale: 1 }
              : { x: 0, y: 0, rotate: 0, opacity: 0, scale: 0.4 }
          }
          transition={{ duration: t(0.7), delay: t(0.35 + index * 0.1), ease: "backOut" }}
        />
      ))}

      {/* The cloud, in two halves that drift apart. */}
      <motion.div
        className="absolute inset-0 overflow-hidden"
        style={{ clipPath: "inset(0 49% 0 0)" }}
        initial={false}
        animate={opening ? { x: reduce ? -20 : -90, opacity: reduce ? 0 : 0.85 } : { x: 0, opacity: 1 }}
        transition={{ duration: t(0.9), ease: "easeInOut" }}
      >
        <Cloud className="absolute bottom-0 h-auto w-full" />
      </motion.div>
      <motion.div
        className="absolute inset-0 overflow-hidden"
        style={{ clipPath: "inset(0 0 0 49%)" }}
        initial={false}
        animate={opening ? { x: reduce ? 20 : 90, opacity: reduce ? 0 : 0.85 } : { x: 0, opacity: 1 }}
        transition={{ duration: t(0.9), ease: "easeInOut" }}
      >
        <Cloud className="absolute bottom-0 h-auto w-full" />
      </motion.div>
    </div>
  );
}
