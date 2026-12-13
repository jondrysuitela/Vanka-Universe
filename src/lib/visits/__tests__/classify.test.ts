import { describe, expect, it } from "vitest";

import { isTrackedPath, pageLabel, parseUserAgent, visitSource } from "@/lib/visits/classify";

const IPHONE_SAFARI =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
const ANDROID_CHROME =
  "Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36";
const WINDOWS_EDGE =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 Edg/126.0.0.0";
const INSTAGRAM_APP =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 339.0.3.12.91";
const FACEBOOK_APP =
  "Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/470.0.0.40.97;]";

describe("parseUserAgent", () => {
  it("reads phones, computers and in-app browsers", () => {
    expect(parseUserAgent(IPHONE_SAFARI)).toEqual({ device: "HP", browser: "Safari", os: "iOS", bot: false });
    expect(parseUserAgent(ANDROID_CHROME)).toEqual({ device: "HP", browser: "Chrome", os: "Android", bot: false });
    expect(parseUserAgent(WINDOWS_EDGE)).toEqual({ device: "Komputer", browser: "Edge", os: "Windows", bot: false });
    expect(parseUserAgent(INSTAGRAM_APP).browser).toBe("Instagram");
    expect(parseUserAgent(FACEBOOK_APP).browser).toBe("Facebook");
  });

  it("flags link-preview bots and empty agents", () => {
    expect(parseUserAgent("facebookexternalhit/1.1").bot).toBe(true);
    expect(parseUserAgent("WhatsApp/2.23.20.0 A").bot).toBe(true);
    expect(parseUserAgent("Googlebot/2.1").bot).toBe(true);
    expect(parseUserAgent("").bot).toBe(true);
    expect(parseUserAgent(IPHONE_SAFARI).bot).toBe(false);
  });
});

describe("visitSource", () => {
  const base = { userAgent: IPHONE_SAFARI, ownHost: "www.vanka-universe.online" };

  it("names known referrers", () => {
    expect(visitSource({ ...base, referrer: "https://l.facebook.com/l.php?u=x" })).toBe("Facebook");
    expect(visitSource({ ...base, referrer: "https://www.google.co.id/" })).toBe("Google");
    expect(visitSource({ ...base, referrer: "https://web.whatsapp.com/" })).toBe("WhatsApp");
    expect(visitSource({ ...base, referrer: "https://blog.example.org/post" })).toBe("blog.example.org");
  });

  it("prefers utm_source and falls back to the in-app browser, then 'Langsung'", () => {
    expect(visitSource({ ...base, referrer: "", utmSource: "wa" })).toBe("WhatsApp");
    expect(visitSource({ ...base, referrer: "", userAgent: INSTAGRAM_APP })).toBe("Instagram");
    expect(visitSource({ ...base, referrer: "" })).toBe("Langsung");
  });

  it("does not count the site itself as a source", () => {
    expect(visitSource({ ...base, referrer: "https://vanka-universe.online/" })).toBe("Langsung");
  });
});

describe("isTrackedPath / pageLabel", () => {
  it("tracks public pages only", () => {
    expect(isTrackedPath("/")).toBe(true);
    expect(isTrackedPath("/arsip-ibu")).toBe(true);
    expect(isTrackedPath("/admin")).toBe(false);
    expect(isTrackedPath("/admin/visitors")).toBe(false);
    expect(isTrackedPath("/api/visits")).toBe(false);
    expect(isTrackedPath("https://evil.example/")).toBe(false);
    expect(isTrackedPath("/<script>")).toBe(false);
  });

  it("names the main pages", () => {
    expect(pageLabel("/")).toBe("Halaman depan");
    expect(pageLabel("/arsip-ibu")).toBe("Arsip Privat");
    expect(pageLabel("/memory-archive/2026")).toBe("Arsip Kenangan");
  });
});
