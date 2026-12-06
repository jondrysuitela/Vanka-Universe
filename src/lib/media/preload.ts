"use client";

import { useEffect } from "react";

/** How many images download at the same time while preloading. */
const PRELOAD_CONCURRENCY = 2;

/**
 * Warms the browser cache with the given image URLs in the background, so a
 * photo is already there when the gallery shows it instead of starting its
 * download at that moment.
 *
 * - Starts after `delayMs`, so it never competes with what the page needs
 *   first (the scene, the music).
 * - Downloads at most `PRELOAD_CONCURRENCY` at once, in the given order.
 * - Stops when the component unmounts or the list changes.
 *
 * The browser fetches the same URL the gallery uses (with its cookies), so
 * access checks are unchanged; the media routes send an ETag, so a cached
 * copy is reused.
 */
export function usePreloadImages(urls: readonly string[], delayMs = 0): void {
  // A string key, so a new array with the same URLs does not restart it.
  const key = urls.join("\n");

  useEffect(() => {
    const list = key ? key.split("\n") : [];
    if (list.length === 0 || typeof window === "undefined" || typeof window.Image !== "function") return;

    let cancelled = false;
    let next = 0;
    const pending = new Set<HTMLImageElement>();

    const startOne = () => {
      if (cancelled || next >= list.length) return;
      const image = new window.Image();
      image.decoding = "async";
      pending.add(image);
      const done = () => {
        pending.delete(image);
        startOne();
      };
      image.onload = done;
      image.onerror = done;
      image.src = list[next];
      next += 1;
    };

    const timer = window.setTimeout(() => {
      for (let slot = 0; slot < PRELOAD_CONCURRENCY; slot += 1) startOne();
    }, delayMs);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      for (const image of pending) {
        image.onload = null;
        image.onerror = null;
      }
      pending.clear();
    };
  }, [key, delayMs]);
}
