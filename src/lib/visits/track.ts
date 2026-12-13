import { isTrackedPath } from "@/lib/visits/classify";
import { isTrackingDisabled } from "@/lib/visits/opt-out";

/**
 * Browser-side sender for `/api/visits`. Used by `VisitTracker` for page
 * views and by pages for steps inside them (e.g. "/arsip-ibu/terbuka" when
 * the archive PIN is accepted). Never throws; an admin's own browser is
 * never counted.
 */

const STORAGE_KEY = "vu-visitor";

/** A random id kept in this browser only, so repeat visits count once. */
function visitorId(): string {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored && /^[A-Za-z0-9_-]{8,64}$/.test(stored)) return stored;
    const bytes = new Uint8Array(16);
    window.crypto.getRandomValues(bytes);
    const fresh = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
    window.localStorage.setItem(STORAGE_KEY, fresh);
    return fresh;
  } catch {
    // Private mode or storage blocked: still count, with a one-off id.
    return `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function trackVisit(path: string): void {
  try {
    if (!isTrackedPath(path) || isTrackingDisabled()) return;
    const params = new URLSearchParams(window.location.search);
    void fetch("/api/visits", {
      method: "POST",
      keepalive: true,
      headers: { "content-type": "application/json", "x-vanka-request": "1" },
      body: JSON.stringify({
        visitorId: visitorId(),
        path,
        referrer: document.referrer.slice(0, 500),
        utmSource: params.get("utm_source")?.slice(0, 60) ?? null,
      }),
    }).catch(() => {});
  } catch {
    // Counting visits must never affect the visitor.
  }
}
