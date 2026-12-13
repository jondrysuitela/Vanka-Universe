"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

import { isTrackedPath } from "@/lib/visits/classify";

const STORAGE_KEY = "vu-visitor";

/** A random id kept in this browser only, so repeat visits count once. */
function visitorId(): string | null {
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
    return null;
  }
}

/**
 * Records an anonymous page view of the public site (see `/api/visits`).
 * Mounted once in the root layout; sends one small request per page change.
 * Admin pages are never recorded. Failures are ignored: counting visits must
 * never affect the visitor.
 */
export default function VisitTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname || !isTrackedPath(pathname)) return;
    const id =
      visitorId() ??
      `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
    const params = new URLSearchParams(window.location.search);
    // The referrer only means something on the first page of a visit.
    const referrer = document.referrer;
    void fetch("/api/visits", {
      method: "POST",
      keepalive: true,
      headers: { "content-type": "application/json", "x-vanka-request": "1" },
      body: JSON.stringify({
        visitorId: id,
        path: pathname,
        referrer: referrer.slice(0, 500),
        utmSource: params.get("utm_source")?.slice(0, 60) ?? null,
      }),
    }).catch(() => {});
  }, [pathname]);

  return null;
}
