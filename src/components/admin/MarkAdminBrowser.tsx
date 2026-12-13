"use client";

import { useEffect } from "react";

import { setTrackingDisabled } from "@/lib/visits/opt-out";

/**
 * Rendered only inside the protected admin layout (after the session check):
 * a browser that has opened the dashboard belongs to an admin, so its visits
 * to the public site are not counted on the "Pengunjung" page.
 */
export default function MarkAdminBrowser() {
  useEffect(() => {
    setTrackingDisabled(true);
  }, []);
  return null;
}
