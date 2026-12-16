// @vitest-environment jsdom
import "../../../app/__tests__/jsdom-stubs";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";

const { signOut } = vi.hoisted(() => ({ signOut: vi.fn<(reason?: string) => Promise<void>>(async () => {}) }));
vi.mock("@/lib/auth/client-logout", () => ({ signOut }));

import AdminIdleLogout, { ADMIN_IDLE_MS } from "@/components/admin/AdminIdleLogout";

const fetchMock = vi.fn(async () => new Response("{}", { status: 200 }));

beforeEach(() => {
  vi.useFakeTimers();
  signOut.mockClear();
  fetchMock.mockClear();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("AdminIdleLogout", () => {
  it("signs out after 15 minutes without activity", () => {
    render(<AdminIdleLogout />);
    vi.advanceTimersByTime(ADMIN_IDLE_MS - 60_000);
    expect(signOut).not.toHaveBeenCalled();
    vi.advanceTimersByTime(90_000);
    expect(signOut).toHaveBeenCalledWith("idle");
  });

  it("stays signed in while the admin keeps working, and keeps the session alive", () => {
    render(<AdminIdleLogout />);
    for (let minute = 0; minute < 30; minute += 1) {
      vi.advanceTimersByTime(60_000);
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "a" }));
    }
    expect(signOut).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledWith("/api/auth/me", expect.anything());
  });
});
