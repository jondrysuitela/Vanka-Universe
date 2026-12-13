import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { recordVisit } = vi.hoisted(() => ({
  recordVisit: vi.fn<(visit: unknown) => Promise<boolean>>(async () => true),
}));
vi.mock("@/lib/visits/repository", () => ({ recordVisit }));

import { POST } from "@/app/api/visits/route";

const ORIGIN = "http://localhost:3000";
const PHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";

function visit(body: unknown, headers: Record<string, string> = {}): Request {
  return new Request(`${ORIGIN}/api/visits`, {
    method: "POST",
    headers: {
      origin: ORIGIN,
      "content-type": "application/json",
      "x-vanka-request": "1",
      "user-agent": PHONE,
      ...headers,
    },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  recordVisit.mockClear();
  vi.stubEnv("APP_ORIGIN", ORIGIN);
});

describe("POST /api/visits", () => {
  it("records a page view with device, place and source, and no IP", async () => {
    const response = await POST(
      visit(
        { visitorId: "abcdef0123456789", path: "/", referrer: "https://l.facebook.com/" },
        { "x-vercel-ip-country": "ID", "x-vercel-ip-city": "Jayapura", "x-forwarded-for": "1.2.3.4" },
      ),
    );
    expect(response.status).toBe(204);
    expect(recordVisit).toHaveBeenCalledWith({
      visitorId: "abcdef0123456789",
      path: "/",
      source: "Facebook",
      country: "ID",
      city: "Jayapura",
      device: "HP",
      browser: "Safari",
      os: "iOS",
    });
    expect(JSON.stringify(recordVisit.mock.calls)).not.toContain("1.2.3.4");
  });

  it("skips bots and admin pages without saying so", async () => {
    const bot = await POST(
      visit({ visitorId: "abcdef0123456789", path: "/" }, { "user-agent": "facebookexternalhit/1.1" }),
    );
    const admin = await POST(visit({ visitorId: "abcdef0123456789", path: "/admin/visitors" }));
    expect(bot.status).toBe(204);
    expect(admin.status).toBe(204);
    expect(recordVisit).not.toHaveBeenCalled();
  });

  it("rejects other sites and malformed input", async () => {
    const foreign = await POST(
      visit({ visitorId: "abcdef0123456789", path: "/" }, { origin: "https://evil.example" }),
    );
    expect(foreign.status).toBe(403);
    const bad = await POST(visit({ visitorId: "x", path: "/" }));
    expect(bad.status).toBe(422);
    const extra = await POST(visit({ visitorId: "abcdef0123456789", path: "/", ip: "1.2.3.4" }));
    expect(extra.status).toBe(422);
    expect(recordVisit).not.toHaveBeenCalled();
  });
});
