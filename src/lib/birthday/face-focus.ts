"use client";

import { useEffect, useState } from "react";

/**
 * Where to centre a cropped birthday photo: on the face(s) in it.
 *
 * Photos are shown with `object-fit: cover`, which crops around the centre, so
 * the face in an upright photo was often cut off. This finds faces in the
 * browser with a small model (`@vladmandic/face-api` tiny face detector,
 * weights served from `/models/face`, no outside service), and returns the
 * `object-position` that keeps them in frame.
 *
 * - The library (~1.3 MB) is loaded only when a photo is first shown, and
 *   only once per page.
 * - Each result is remembered in localStorage per image URL, so a photo seen
 *   before is placed at once without loading the model again.
 * - Until the result is known, and when no face is found, the crop leans to
 *   the upper part of the photo, where faces usually are.
 */

export interface FaceFocus {
  /** Horizontal focus, 0–100 (% of the image width). */
  x: number;
  /** Vertical focus, 0–100 (% of the image height). */
  y: number;
}

/** Used before detection finishes and when no face is found. */
export const DEFAULT_FOCUS: FaceFocus = { x: 50, y: 30 };

const STORAGE_PREFIX = "vu-face:";
const MODEL_URL = "/models/face";

type FaceApi = typeof import("@vladmandic/face-api/dist/face-api.esm.js");

let apiPromise: Promise<FaceApi | null> | null = null;
/** Detections run one after another: the model is shared and GPU-bound. */
let queue: Promise<unknown> = Promise.resolve();

function loadApi(): Promise<FaceApi | null> {
  apiPromise ??= (async () => {
    try {
      const api = await import("@vladmandic/face-api/dist/face-api.esm.js");
      await api.nets.tinyFaceDetector.loadFromUri(MODEL_URL);
      return api;
    } catch {
      return null;
    }
  })();
  return apiPromise;
}

function readCache(src: string): FaceFocus | "none" | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_PREFIX + src);
    if (raw === "none") return "none";
    if (!raw) return null;
    const [x, y] = raw.split(",").map(Number);
    return Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
  } catch {
    return null;
  }
}

function writeCache(src: string, focus: FaceFocus | null): void {
  try {
    window.localStorage.setItem(
      STORAGE_PREFIX + src,
      focus ? `${focus.x.toFixed(1)},${focus.y.toFixed(1)}` : "none",
    );
  } catch {
    // Storage full or blocked: detect again next time.
  }
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("image failed to load"));
    img.src = src;
  });
}

/**
 * Centre of the detected faces as % of the image, weighting bigger faces
 * more; null when there is no face. Exported for tests.
 */
export function focusFromBoxes(
  boxes: Array<{ x: number; y: number; width: number; height: number }>,
  imageWidth: number,
  imageHeight: number,
): FaceFocus | null {
  if (boxes.length === 0 || imageWidth <= 0 || imageHeight <= 0) return null;
  let sum = 0;
  let cx = 0;
  let cy = 0;
  for (const box of boxes) {
    const weight = box.width * box.height;
    sum += weight;
    cx += (box.x + box.width / 2) * weight;
    // Aim a little above the face centre so the eyes sit in the upper third.
    cy += (box.y + box.height * 0.4) * weight;
  }
  const clamp = (value: number) => Math.min(100, Math.max(0, value));
  return {
    x: clamp(((cx / sum) / imageWidth) * 100),
    y: clamp(((cy / sum) / imageHeight) * 100),
  };
}

async function detect(src: string): Promise<FaceFocus | null> {
  const api = await loadApi();
  // Not cached as "no face": the model may load next time.
  if (!api) throw new Error("face model unavailable");
  const img = await loadImage(src);
  const results = await api.detectAllFaces(
    img,
    new api.TinyFaceDetectorOptions({ inputSize: 416, scoreThreshold: 0.45 }),
  );
  return focusFromBoxes(
    results.map((r) => r.box),
    img.naturalWidth,
    img.naturalHeight,
  );
}

/**
 * The face focus for an image URL: DEFAULT_FOCUS at first, then the detected
 * one. Pass `enabled = false` (videos, `contain` fit) to skip detection.
 */
export function useFaceFocus(src: string | undefined, enabled = true): FaceFocus {
  const [found, setFound] = useState<{ src: string; focus: FaceFocus } | null>(null);

  useEffect(() => {
    if (!src || !enabled) return;
    const cached = readCache(src);
    if (cached === "none") return;
    let active = true;
    if (cached) {
      // Not a synchronous setState in the effect body: a resolved promise.
      void Promise.resolve().then(() => active && setFound({ src, focus: cached }));
      return () => {
        active = false;
      };
    }
    const job = queue.then(() => (active ? detect(src) : undefined));
    queue = job.catch(() => {});
    job
      .then((focus) => {
        if (focus === undefined) return; // skipped: component left
        writeCache(src, focus);
        if (active && focus) setFound({ src, focus });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [src, enabled]);

  return found && found.src === src ? found.focus : DEFAULT_FOCUS;
}
