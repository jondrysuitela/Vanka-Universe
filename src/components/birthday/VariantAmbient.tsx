"use client";

import type { ExperienceVariant } from "@/lib/birthday/experience-theme";
import BirthdayAmbientEffects from "./BirthdayAmbientEffects";
import GardenAmbient from "./garden/GardenAmbient";
import StoryAmbient from "./storybook/StoryAmbient";
import SkyAmbient from "./sky/SkyAmbient";

/** The ambient layer of a scene set: night-sky celebration, garden, storybook sky or cloud sky. */
export default function VariantAmbient({ variant }: { variant: ExperienceVariant }) {
  if (variant === "garden") return <GardenAmbient />;
  if (variant === "storybook") return <StoryAmbient />;
  if (variant === "sky") return <SkyAmbient />;
  return <BirthdayAmbientEffects />;
}

/** Shape of the full-screen opening burst for a scene set. */
export function burstShape(variant: ExperienceVariant): "spark" | "petal" | "star" | "puff" {
  if (variant === "garden") return "petal";
  if (variant === "storybook") return "star";
  if (variant === "sky") return "puff";
  return "spark";
}
