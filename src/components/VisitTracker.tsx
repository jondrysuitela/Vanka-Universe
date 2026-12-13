"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

import { trackVisit } from "@/lib/visits/track";

/**
 * Records an anonymous page view of the public site (see `/api/visits`).
 * Mounted once in the root layout; sends one small request per page change.
 * Admin pages and an admin's own browser (see MarkAdminBrowser) are never
 * recorded. Failures are ignored: counting visits must never affect the
 * visitor.
 */
export default function VisitTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname) trackVisit(pathname);
  }, [pathname]);

  return null;
}
