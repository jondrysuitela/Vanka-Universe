/**
 * Browser-side sign-out: revoke the session on the server, then load the
 * login page fresh (a full navigation, so no dashboard state survives).
 * Goes to the login page even when the request fails; the server-side
 * session then still expires on its own (see SESSION_IDLE_MINUTES).
 */
export async function signOut(reason?: "idle"): Promise<void> {
  try {
    await fetch("/api/auth/logout", {
      method: "POST",
      headers: { "content-type": "application/json", "x-vanka-request": "1" },
      body: "{}",
      cache: "no-store",
    });
  } catch {
    // Offline: the session still ends by itself on the server.
  }
  window.location.replace(reason ? `/admin/login?alasan=${reason}` : "/admin/login");
}
