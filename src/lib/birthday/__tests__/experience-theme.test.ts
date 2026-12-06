import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import {
  AGE_ONE_TONES,
  experienceCopy,
  experienceThemeVars,
  experienceTones,
  experienceVariant,
  formatBirthdayDateEn,
  mixHex,
  ordinalEn,
  ordinalId,
  rgbTriplet,
} from "@/lib/birthday/experience-theme";
import { countdownCycle } from "@/lib/birthday/experience-open";
import { resolveThemeAge } from "@/components/birthday/BirthdayExperiencePlayer";
import { BIRTHDAY_THEMES, getThemeByAge } from "@/lib/birthday/theme-registry";

const HEX = /^#[0-9a-f]{6}$/;
const TRIPLET = /^\d{1,3},\d{1,3},\d{1,3}$/;

describe("experience tones", () => {
  it("keeps the original age-1 colours verbatim", () => {
    expect(experienceTones(1)).toEqual(AGE_ONE_TONES);
    expect(experienceThemeVars(1)["--vu-accent"]).toBe("#e9c67c");
    expect(experienceThemeVars(1)["--vu-accent-rgb"]).toBe("233,198,124");
  });

  it("declares the same age-1 tokens on :root in globals.css", () => {
    const css = readFileSync(
      fileURLToPath(new URL("../../../app/globals.css", import.meta.url)),
      "utf-8",
    );
    for (const [name, value] of Object.entries(experienceThemeVars(1))) {
      expect(css, name).toContain(`${name}: ${value};`);
    }
  });

  it("derives a distinct look for age 2 from its own palette", () => {
    const garden = getThemeByAge(2)!;
    const tones = experienceTones(2);
    expect(tones.accent).toBe(garden.palette.accent);
    expect(tones.primary).toBe(garden.palette.primary);
    expect(tones.void).toBe(garden.palette.gradient[0]);
    expect(tones).not.toEqual(AGE_ONE_TONES);
  });

  it("produces valid colour values for every age", () => {
    for (const theme of BIRTHDAY_THEMES) {
      for (const [name, value] of Object.entries(experienceThemeVars(theme.age))) {
        expect(value, `${theme.age} ${name}`).toMatch(name.endsWith("-rgb") ? TRIPLET : HEX);
      }
    }
  });

  it("falls back to age 1 for an unknown age", () => {
    expect(experienceTones(99)).toEqual(AGE_ONE_TONES);
  });

  it("mixes and converts colours", () => {
    expect(mixHex("#000000", "#ffffff", 0)).toBe("#000000");
    expect(mixHex("#000000", "#ffffff", 1)).toBe("#ffffff");
    expect(mixHex("#000000", "#ffffff", 0.5)).toBe("#808080");
    expect(rgbTriplet("#0b1226")).toBe("11,18,38");
  });
});

describe("experience copy", () => {
  it("keeps the original age-1 wording", () => {
    const copy = experienceCopy(1);
    expect(copy.title).toBe("Vanka's First Universe");
    expect(copy.orbitLine).toBe("First Orbit · 27 October 2026");
    expect(copy.happyBirthday).toBe("Happy First Birthday, Vanka");
    expect(copy.closingLine).toBe("In your first year you taught the sky around us how to glow.");
    expect(copy.tagline).toBe("One year of light, laughter, and love.");
    expect(copy.yearAdjective).toBe("first-year");
    expect(copy.birthdayId).toBe("ulang tahun pertama");
    expect(copy.celebrationLine).toBe(
      "Satu tahun pertama di antara bintang dimulai. Seluruh semesta merayakanmu.",
    );
  });

  it("uses the age-2 theme and ordinals", () => {
    const copy = experienceCopy(2);
    expect(copy.title).toBe("Little Garden of Wonders");
    expect(copy.orbitLine).toBe("Second Orbit · 27 October 2027");
    expect(copy.happyBirthday).toBe("Happy Second Birthday, Vanka");
    expect(copy.tagline).toBe("Two years of light, laughter, and love.");
    expect(copy.yearPhrase).toBe("second year");
    expect(copy.birthdayId).toBe("ulang tahun kedua");
    expect(copy.celebrationLine).toBe("Ulang tahun kedua di antara bintang. Seluruh semesta merayakanmu.");
  });

  it("has ordinals and dates for the whole catalogue", () => {
    expect(ordinalEn(17)).toBe("Seventeenth");
    expect(ordinalId(12)).toBe("kedua belas");
    expect(formatBirthdayDateEn(17)).toBe("27 October 2042");
    for (const theme of BIRTHDAY_THEMES) {
      expect(experienceCopy(theme.age).title).toBe(theme.title);
    }
  });
});

describe("experience variant", () => {
  it("uses the garden, storybook and sky scenes for ages 2, 3 and 4", () => {
    expect(experienceVariant(2)).toBe("garden");
    expect(experienceVariant(3)).toBe("storybook");
    expect(experienceVariant(4)).toBe("sky");
    for (const theme of BIRTHDAY_THEMES) {
      if (theme.age > 4 || theme.age === 1) expect(experienceVariant(theme.age)).toBe("cosmic");
    }
  });

  it("keeps the original cosmic wording for age 1", () => {
    const copy = experienceCopy(1);
    expect(copy.variant).toBe("cosmic");
    expect(copy.introButton).toBe("Buka Hadiah");
    expect(copy.introPrompt).toBe("Something magical is waiting for you…");
    expect(copy.letterButton).toBe("Buka Surat");
    expect(copy.memoryLabel).toBe("Kotak Kenangan");
    expect(copy.memoryPrompt).toBe("Buka kotak ini untuk melihat galeri kenangan.");
    expect(copy.memoryButton).toBe("Buka Kenangan");
    expect(copy.closingLabel).toBe("A Universe of Love");
    expect(copy.introAriaLabel).toBe("Buka hadiah dan mulai cerita ulang tahun pertama Vanka");
    expect(copy.countdownBadge).toBe("A new orbit begins");
  });

  it("uses garden wording for age 2", () => {
    const copy = experienceCopy(2);
    expect(copy.variant).toBe("garden");
    expect(copy.introButton).toBe("Sentuh Benih");
    expect(copy.letterButton).toBe("Buka Daun");
    expect(copy.memoryLabel).toBe("Taman Kenangan");
    expect(copy.memoryButton).toBe("Mekarkan Bunga");
    expect(copy.closingLabel).toBe("A Garden of Love");
    expect(copy.introAriaLabel).toBe("Sentuh benih dan mulai cerita ulang tahun kedua Vanka");
    expect(copy.memoryBusy).toBe("Bermekaran…");
  });

  it("uses storybook wording for age 3", () => {
    const copy = experienceCopy(3);
    expect(copy.variant).toBe("storybook");
    expect(copy.title).toBe("Once Upon a Little Star");
    expect(copy.introButton).toBe("Buka Buku");
    expect(copy.introAriaLabel).toBe("Buka buku cerita dan mulai cerita ulang tahun ketiga Vanka");
    expect(copy.letterButton).toBe("Buka Halaman");
    expect(copy.memoryLabel).toBe("Album Dongeng");
    expect(copy.memoryButton).toBe("Buka Album");
    expect(copy.closingLabel).toBe("A Story of Love");
    expect(copy.countdownBadge).toBe("A new chapter begins");
  });

  it("uses sky wording for age 4", () => {
    const copy = experienceCopy(4);
    expect(copy.variant).toBe("sky");
    expect(copy.title).toBe("The Sky Is My Playground");
    expect(copy.introButton).toBe("Lompat ke Awan");
    expect(copy.introAriaLabel).toBe("Lompat ke awan dan mulai cerita ulang tahun keempat Vanka");
    expect(copy.letterButton).toBe("Tangkap Surat");
    expect(copy.memoryLabel).toBe("Awan Kenangan");
    expect(copy.memoryButton).toBe("Tiup Awan");
    expect(copy.closingLabel).toBe("A Sky Full of Love");
    expect(copy.countdownBadge).toBe("A new adventure takes off");
  });
});

describe("countdownCycle", () => {
  it("targets the first birthday before it happens", () => {
    expect(countdownCycle(new Date("2026-10-01T00:00:00.000Z"))?.year).toBe(2026);
  });

  it("stays on the birthday that is being celebrated today", () => {
    // 27 Oct 2026, 12:00 WIT (UTC+9)
    expect(countdownCycle(new Date("2026-10-27T03:00:00.000Z"))?.year).toBe(2026);
  });

  it("moves to the next birthday once the previous one is over", () => {
    const cycle = countdownCycle(new Date("2026-12-06T00:00:00.000Z"));
    expect(cycle?.year).toBe(2027);
    expect(cycle?.age).toBe(2);
  });

  it("returns null after the last edition", () => {
    expect(countdownCycle(new Date("2043-01-01T00:00:00.000Z"))).toBeNull();
  });
});

describe("resolveThemeAge", () => {
  const afterSecond = new Date("2027-12-01T00:00:00.000Z");

  it("prefers an explicit edition", () => {
    expect(resolveThemeAge(false, 1, 3, afterSecond)).toBe(3);
  });

  it("uses the draft age in an admin preview", () => {
    expect(resolveThemeAge(true, 2, null, afterSecond)).toBe(2);
  });

  it("uses the newest revealed edition for the public default", () => {
    expect(resolveThemeAge(false, 1, null, afterSecond)).toBe(2);
  });

  it("falls back to the draft age before any reveal", () => {
    expect(resolveThemeAge(false, 1, null, new Date("2026-01-01T00:00:00.000Z"))).toBe(1);
  });
});
