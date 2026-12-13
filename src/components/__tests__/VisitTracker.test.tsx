// @vitest-environment jsdom
import "../../app/__tests__/jsdom-stubs";
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let pathname = "/";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

import VisitTracker from "@/components/VisitTracker";
import MarkAdminBrowser from "@/components/admin/MarkAdminBrowser";
import { NO_TRACK_KEY } from "@/lib/visits/opt-out";

const fetchMock = vi.fn(async () => new Response(null, { status: 204 }));

beforeEach(() => {
  pathname = "/";
  window.localStorage.clear();
  fetchMock.mockClear();
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("VisitTracker", () => {
  it("records a public page view", () => {
    render(<VisitTracker />);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]).toEqual(["/api/visits", expect.objectContaining({ method: "POST" })]);
  });

  it("does not record admin pages", () => {
    pathname = "/admin/visitors";
    render(<VisitTracker />);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("does not record a browser that has opened the admin dashboard", () => {
    render(<MarkAdminBrowser />);
    expect(window.localStorage.getItem(NO_TRACK_KEY)).toBe("1");
    render(<VisitTracker />);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
