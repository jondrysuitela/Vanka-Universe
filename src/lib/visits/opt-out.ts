/**
 * "Do not count this browser": a flag in localStorage that `VisitTracker`
 * checks before recording a visit. It is set automatically when an admin
 * opens the dashboard, so the owner's own computers and phones are not
 * counted as visitors. Browser-side only; it is not a security control.
 */

export const NO_TRACK_KEY = "vu-no-track";

export function isTrackingDisabled(): boolean {
  try {
    return window.localStorage.getItem(NO_TRACK_KEY) === "1";
  } catch {
    return false;
  }
}

export function setTrackingDisabled(disabled: boolean): void {
  try {
    if (disabled) window.localStorage.setItem(NO_TRACK_KEY, "1");
    else window.localStorage.removeItem(NO_TRACK_KEY);
  } catch {
    // Storage blocked: nothing to remember.
  }
}
