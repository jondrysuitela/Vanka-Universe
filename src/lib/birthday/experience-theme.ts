import type { CSSProperties } from "react";

import {
  BIRTH_DATE,
  FIRST_THEME_AGE,
  birthdayYear,
  getThemeByAge,
  type BirthdayTheme,
} from "@/lib/birthday/theme-registry";

/**
 * Per-edition look and copy of the birthday experience (Tahap 1).
 *
 * The experience components never hard-code a colour or "first birthday"
 * wording any more. They read:
 *  - CSS custom properties `--vu-*` (see `experienceThemeStyle`), set on the
 *    experience's root element. `globals.css` declares the same properties on
 *    `:root` with the age-1 values, so anything rendered outside a themed root
 *    keeps the original look.
 *  - Copy from `experienceCopy(age)`.
 *
 * Age 1 keeps its EXACT original colours (`AGE_ONE_TONES`); every other age
 * derives its tones from its own palette in the theme registry. The scene
 * structure (gift box → opening → letter → memory box → closing) is shared;
 * per-theme scenes are a later stage.
 */

export interface ExperienceTones {
  accent: string;
  /** Light accent for headings and labels. */
  accentSoft: string;
  /** Paler accent for ribbons and sparkles. */
  accentPale: string;
  /** Mid stop of the title gradient. */
  accentLight: string;
  /** Bright, saturated accent for the countdown. */
  accentGlow: string;
  /** Very pale accent ("cream"). */
  accentCream: string;
  /** Dark end of accent gradients. */
  accentDeep: string;
  /** Bottom stop of the primary button. */
  accentWarm: string;
  /** Handwritten (script) text. */
  accentScript: string;
  /** Text on an accent-filled button. */
  onAccent: string;
  text: string;
  primary: string;
  secondary: string;
  surface: string;
  /** Darkest background ("void"). */
  void: string;
  /** Gift box / memory box. */
  boxTop: string;
  boxLow: string;
  boxMid: string;
  boxEnd: string;
  /** Envelope. */
  envelopeTop: string;
  envelopeFlap: string;
  /** Night-sky gradient stops (light → dark). */
  sky1: string;
  sky2: string;
  sky3: string;
  /** Soft aurora blobs behind the scene. */
  auroraA: string;
  auroraB: string;
}

/** The original (age 1) experience colours, verbatim. */
export const AGE_ONE_TONES: ExperienceTones = {
  accent: "#e9c67c",
  accentSoft: "#f6e3b2",
  accentPale: "#f7e6bb",
  accentLight: "#eecb8b",
  accentGlow: "#f6d77a",
  accentCream: "#fff0c4",
  accentDeep: "#c99b53",
  accentWarm: "#d8ab5e",
  accentScript: "#f0d9a4",
  onAccent: "#20160a",
  text: "#fdf3d8",
  primary: "#0b1226",
  secondary: "#1b2f5e",
  surface: "#0a1330",
  void: "#04060f",
  boxTop: "#2a4a8f",
  boxLow: "#0d1834",
  boxMid: "#0f1b3a",
  boxEnd: "#050a18",
  envelopeTop: "#16264d",
  envelopeFlap: "#24407f",
  sky1: "#14264f",
  sky2: "#0a1433",
  sky3: "#070d1f",
  auroraA: "#6366f1",
  auroraB: "#38bdf8",
};

type Rgb = readonly [number, number, number];

function parseHex(hex: string): Rgb {
  const value = hex.replace("#", "");
  const full = value.length === 3 ? value.replace(/./g, (c) => c + c) : value;
  const n = Number.parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function toHex([r, g, b]: Rgb): string {
  return `#${[r, g, b].map((c) => Math.round(c).toString(16).padStart(2, "0")).join("")}`;
}

/** Linear sRGB mix: `t = 0` → `a`, `t = 1` → `b`. */
export function mixHex(a: string, b: string, t: number): string {
  const ca = parseHex(a);
  const cb = parseHex(b);
  return toHex([0, 1, 2].map((i) => ca[i] + (cb[i] - ca[i]) * t) as unknown as Rgb);
}

/** "233,198,124" — for `rgba(var(--vu-x-rgb), alpha)`. */
export function rgbTriplet(hex: string): string {
  return parseHex(hex).join(",");
}

const WHITE = "#ffffff";
const BLACK = "#000000";

/** Tones derived from a registry palette (every age except 1). */
export function deriveTones(theme: BirthdayTheme): ExperienceTones {
  const { accent, primary, secondary, surface, text, gradient } = theme.palette;
  const deepest = gradient[0];
  return {
    accent,
    accentSoft: mixHex(accent, WHITE, 0.55),
    accentPale: mixHex(accent, WHITE, 0.6),
    accentLight: mixHex(accent, WHITE, 0.2),
    accentGlow: mixHex(accent, WHITE, 0.3),
    accentCream: mixHex(accent, WHITE, 0.72),
    accentDeep: mixHex(accent, BLACK, 0.2),
    accentWarm: mixHex(accent, BLACK, 0.08),
    accentScript: mixHex(accent, WHITE, 0.45),
    onAccent: mixHex(accent, BLACK, 0.88),
    text,
    primary,
    secondary,
    surface,
    void: deepest,
    boxTop: mixHex(secondary, WHITE, 0.15),
    boxLow: mixHex(primary, secondary, 0.3),
    boxMid: mixHex(primary, secondary, 0.35),
    boxEnd: mixHex(deepest, primary, 0.4),
    envelopeTop: mixHex(primary, secondary, 0.6),
    envelopeFlap: mixHex(secondary, WHITE, 0.1),
    sky1: mixHex(primary, secondary, 0.6),
    sky2: mixHex(primary, secondary, 0.15),
    sky3: mixHex(deepest, primary, 0.5),
    auroraA: mixHex(secondary, WHITE, 0.35),
    auroraB: mixHex(accent, secondary, 0.4),
  };
}

/** Tones of one edition. Unknown ages fall back to age 1. */
export function experienceTones(age: number): ExperienceTones {
  const theme = getThemeByAge(age);
  if (!theme || theme.age === FIRST_THEME_AGE) return AGE_ONE_TONES;
  return deriveTones(theme);
}

/** CSS custom properties for an experience root (`style={...}`). */
export function experienceThemeVars(age: number): Record<string, string> {
  const t = experienceTones(age);
  return {
    "--vu-accent": t.accent,
    "--vu-accent-rgb": rgbTriplet(t.accent),
    "--vu-accent-soft": t.accentSoft,
    "--vu-accent-pale": t.accentPale,
    "--vu-accent-pale-rgb": rgbTriplet(t.accentPale),
    "--vu-accent-light": t.accentLight,
    "--vu-accent-glow": t.accentGlow,
    "--vu-accent-glow-rgb": rgbTriplet(t.accentGlow),
    "--vu-accent-cream": t.accentCream,
    "--vu-accent-deep": t.accentDeep,
    "--vu-accent-warm": t.accentWarm,
    "--vu-accent-script": t.accentScript,
    "--vu-on-accent": t.onAccent,
    "--vu-text": t.text,
    "--vu-text-rgb": rgbTriplet(t.text),
    "--vu-primary": t.primary,
    "--vu-primary-rgb": rgbTriplet(t.primary),
    "--vu-secondary": t.secondary,
    "--vu-surface": t.surface,
    "--vu-void": t.void,
    "--vu-void-rgb": rgbTriplet(t.void),
    "--vu-box-top": t.boxTop,
    "--vu-box-low": t.boxLow,
    "--vu-box-mid": t.boxMid,
    "--vu-box-end": t.boxEnd,
    "--vu-envelope-top": t.envelopeTop,
    "--vu-envelope-flap": t.envelopeFlap,
    "--vu-sky-1": t.sky1,
    "--vu-sky-2": t.sky2,
    "--vu-sky-3": t.sky3,
    "--vu-aurora-a-rgb": rgbTriplet(t.auroraA),
    "--vu-aurora-b-rgb": rgbTriplet(t.auroraB),
  };
}

/** Same as `experienceThemeVars`, typed for a React `style` prop. */
export function experienceThemeStyle(age: number): CSSProperties {
  return experienceThemeVars(age) as CSSProperties;
}

const ORDINALS_EN = [
  "First",
  "Second",
  "Third",
  "Fourth",
  "Fifth",
  "Sixth",
  "Seventh",
  "Eighth",
  "Ninth",
  "Tenth",
  "Eleventh",
  "Twelfth",
  "Thirteenth",
  "Fourteenth",
  "Fifteenth",
  "Sixteenth",
  "Seventeenth",
] as const;

const ORDINALS_ID = [
  "pertama",
  "kedua",
  "ketiga",
  "keempat",
  "kelima",
  "keenam",
  "ketujuh",
  "kedelapan",
  "kesembilan",
  "kesepuluh",
  "kesebelas",
  "kedua belas",
  "ketiga belas",
  "keempat belas",
  "kelima belas",
  "keenam belas",
  "ketujuh belas",
] as const;

const MONTHS_EN = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

const CARDINALS_EN = [
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
] as const;

/** "First" … "Seventeenth"; ages outside 1–17 fall back to "Age N". */
export function ordinalEn(age: number): string {
  return ORDINALS_EN[age - 1] ?? `Age ${age}`;
}

/** "pertama" … "ketujuh belas"; ages outside 1–17 fall back to "ke-N". */
export function ordinalId(age: number): string {
  return ORDINALS_ID[age - 1] ?? `ke-${age}`;
}

/** e.g. age 1 → "27 October 2026". */
export function formatBirthdayDateEn(age: number): string {
  return `${BIRTH_DATE.day} ${MONTHS_EN[BIRTH_DATE.month - 1]} ${birthdayYear(age)}`;
}

/**
 * Scene set of an edition. "cosmic" is the original gift-box / envelope /
 * memory-box experience; "garden" (age 2, "Little Garden of Wonders") opens a
 * seed, a leaf and a flower bud instead; "storybook" (age 3, "Once Upon a
 * Little Star") opens a storybook, a story page and a fairy-tale album; "sky"
 * (age 4, "The Sky Is My Playground") jumps onto a cloud, catches a paper
 * plane and parts a cloud of memories. Every age without its own scenes uses
 * "cosmic" with its own colours and copy.
 */
export type ExperienceVariant = "cosmic" | "garden" | "storybook" | "sky";

const VARIANT_BY_AGE: Partial<Record<number, ExperienceVariant>> = {
  2: "garden",
  3: "storybook",
  4: "sky",
};

export function experienceVariant(age: number): ExperienceVariant {
  return VARIANT_BY_AGE[age] ?? "cosmic";
}

/** Wording that belongs to a scene set rather than to an age. */
export interface VariantCopy {
  introPrompt: string;
  introButton: string;
  /** Opening button while the opening animation runs. */
  introBusy: string;
  /** Verb of the opening button's accessible label, e.g. "Buka hadiah". */
  introAction: string;
  letterButton: string;
  memoryLabel: string;
  memoryPrompt: string;
  memoryButton: string;
  /** Memory button while the memory scene opens. */
  memoryBusy: string;
  closingLabel: string;
  /** Badge over the countdown celebration. */
  countdownBadge: string;
}

const VARIANT_COPY: Record<ExperienceVariant, VariantCopy> = {
  cosmic: {
    introPrompt: "Something magical is waiting for you…",
    introButton: "Buka Hadiah",
    introBusy: "Membuka…",
    introAction: "Buka hadiah",
    letterButton: "Buka Surat",
    memoryLabel: "Kotak Kenangan",
    memoryPrompt: "Buka kotak ini untuk melihat galeri kenangan.",
    memoryButton: "Buka Kenangan",
    memoryBusy: "Membuka…",
    closingLabel: "A Universe of Love",
    countdownBadge: "A new orbit begins",
  },
  garden: {
    introPrompt: "Sebutir benih kecil menunggu sentuhanmu…",
    introButton: "Sentuh Benih",
    introBusy: "Tumbuh…",
    introAction: "Sentuh benih",
    letterButton: "Buka Daun",
    memoryLabel: "Taman Kenangan",
    memoryPrompt: "Sentuh kuncup ini agar kenangan bermekaran.",
    memoryButton: "Mekarkan Bunga",
    memoryBusy: "Bermekaran…",
    closingLabel: "A Garden of Love",
    countdownBadge: "A new bloom begins",
  },
  storybook: {
    introPrompt: "Pada suatu malam, sebuah buku cerita menunggu untuk dibuka…",
    introButton: "Buka Buku",
    introBusy: "Membuka…",
    introAction: "Buka buku cerita",
    letterButton: "Buka Halaman",
    memoryLabel: "Album Dongeng",
    memoryPrompt: "Buka album ini untuk membaca kisah-kisah kenangan.",
    memoryButton: "Buka Album",
    memoryBusy: "Membalik halaman…",
    closingLabel: "A Story of Love",
    countdownBadge: "A new chapter begins",
  },
  sky: {
    introPrompt: "Awan pertama sudah menunggu untuk dilompati…",
    introButton: "Lompat ke Awan",
    introBusy: "Melompat…",
    introAction: "Lompat ke awan",
    letterButton: "Tangkap Surat",
    memoryLabel: "Awan Kenangan",
    memoryPrompt: "Tiup awan ini agar kenangan melayang keluar.",
    memoryButton: "Tiup Awan",
    memoryBusy: "Melayang…",
    closingLabel: "A Sky Full of Love",
    countdownBadge: "A new adventure takes off",
  },
};

export function variantCopy(variant: ExperienceVariant): VariantCopy {
  return VARIANT_COPY[variant];
}

export interface ExperienceCopy extends VariantCopy {
  /** Which scene set to render. */
  variant: ExperienceVariant;
  /** Theme title, e.g. "Vanka's First Universe". */
  title: string;
  /** Badge above the title, e.g. "First Orbit · 27 October 2026". */
  orbitLine: string;
  /** Closing heading, e.g. "Happy First Birthday, Vanka". */
  happyBirthday: string;
  /** Closing line, e.g. "In your first year you taught the sky around us how to glow." */
  closingLine: string;
  /** Opening tagline, e.g. "One year of light, laughter, and love." */
  tagline: string;
  /** Countdown celebration line (Indonesian). */
  celebrationLine: string;
  /** Line under the title on the opening (gift box / seed) screen. */
  introPrompt: string;
  /** Opening button. */
  introButton: string;
  /** Opening button's accessible label. */
  introAriaLabel: string;
  /** Letter "open" button. */
  letterButton: string;
  /** Memory scene label, e.g. "Kotak Kenangan". */
  memoryLabel: string;
  /** Memory scene hint before it is opened. */
  memoryPrompt: string;
  /** Memory scene "open" button. */
  memoryButton: string;
  /** Closing scene label, e.g. "A Universe of Love". */
  closingLabel: string;
  /** e.g. "first-year" (English, lower case, hyphenated). */
  yearAdjective: string;
  /** e.g. "first year" (English, lower case). */
  yearPhrase: string;
  /** e.g. "tahun pertama". */
  yearPhraseId: string;
  /** e.g. "ulang tahun pertama". */
  birthdayId: string;
}

export function experienceCopy(age: number): ExperienceCopy {
  const theme = getThemeByAge(age);
  const en = ordinalEn(age);
  const lower = en.toLowerCase();
  const id = ordinalId(age);
  const variant = experienceVariant(age);
  const scenes = variantCopy(variant);
  return {
    variant,
    ...scenes,
    introAriaLabel: `${scenes.introAction} dan mulai cerita ulang tahun ${id} Vanka`,
    title: theme?.title ?? `Vanka's ${en} Universe`,
    orbitLine: `${en} Orbit · ${formatBirthdayDateEn(age)}`,
    happyBirthday: `Happy ${en} Birthday, Vanka`,
    closingLine: `In your ${lower} year you taught the sky around us how to glow.`,
    tagline: `${CARDINALS_EN[age - 1] ?? age} ${age === 1 ? "year" : "years"} of light, laughter, and love.`,
    celebrationLine:
      age === FIRST_THEME_AGE
        ? "Satu tahun pertama di antara bintang dimulai. Seluruh semesta merayakanmu."
        : `Ulang tahun ${id} di antara bintang. Seluruh semesta merayakanmu.`,
    yearAdjective: `${lower}-year`,
    yearPhrase: `${lower} year`,
    yearPhraseId: `tahun ${id}`,
    birthdayId: `ulang tahun ${id}`,
  };
}
