"use client";

import { useEffect } from "react";

import { signOut } from "@/lib/auth/client-logout";

/** Sign out after this long without mouse, touch, keyboard or scroll. */
export const ADMIN_IDLE_MS = 15 * 60 * 1000;
/** While the admin is active, tell the server at most this often. */
const KEEP_ALIVE_MS = 4 * 60 * 1000;
const CHECK_MS = 20 * 1000;

const ACTIVITY = ["pointerdown", "keydown", "wheel", "touchstart", "scroll"] as const;

/**
 * Rendered only inside the protected admin layout. Signs the admin out after
 * ADMIN_IDLE_MS without activity, so a dashboard left open on a shared or
 * unattended computer does not stay usable. While the admin is active (for
 * example typing a long letter without saving), it touches `/api/auth/me`
 * every few minutes so the server's 30-minute session does not run out
 * underneath them.
 */
export default function AdminIdleLogout() {
  useEffect(() => {
    let lastActivity = Date.now();
    let lastPing = Date.now();
    let signingOut = false;

    function check() {
      if (signingOut) return;
      const now = Date.now();
      if (now - lastActivity >= ADMIN_IDLE_MS) {
        signingOut = true;
        void signOut("idle");
        return;
      }
      if (lastActivity > lastPing && now - lastPing >= KEEP_ALIVE_MS) {
        lastPing = now;
        void fetch("/api/auth/me", { headers: { accept: "application/json" }, cache: "no-store" })
          .then((response) => {
            // The server already ended the session: go to the login page.
            if (response.status === 401 && !signingOut) {
              signingOut = true;
              void signOut("idle");
            }
          })
          .catch(() => {});
      }
    }

    function onActivity() {
      lastActivity = Date.now();
    }

    // A computer waking from sleep resumes timers late: check at once.
    function onVisible() {
      if (document.visibilityState === "visible") check();
    }

    for (const type of ACTIVITY) window.addEventListener(type, onActivity, { passive: true });
    document.addEventListener("visibilitychange", onVisible);
    const timer = window.setInterval(check, CHECK_MS);
    return () => {
      for (const type of ACTIVITY) window.removeEventListener(type, onActivity);
      document.removeEventListener("visibilitychange", onVisible);
      window.clearInterval(timer);
    };
  }, []);

  return null;
}
