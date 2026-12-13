/**
 * Pure helpers that turn a raw visit (user agent, referrer, path) into the
 * small, readable labels the admin "Pengunjung" page shows. No I/O here.
 */

export interface DeviceInfo {
  device: "HP" | "Tablet" | "Komputer";
  browser: string;
  os: string;
  bot: boolean;
}

const BOT_PATTERN =
  /bot|crawl|spider|slurp|facebookexternalhit|facebookcatalog|whatsapp\/|telegrambot|preview|headless|lighthouse|pingdom|uptime|curl|wget|python-requests|node-fetch|axios/i;

/** Device, browser and OS from a user agent. Unknown parts read "Lainnya". */
export function parseUserAgent(userAgent: string): DeviceInfo {
  const ua = userAgent || "";
  const bot = ua.length === 0 || BOT_PATTERN.test(ua);

  let os = "Lainnya";
  if (/iPhone|iPod/.test(ua)) os = "iOS";
  else if (/iPad/.test(ua)) os = "iPadOS";
  else if (/Android/.test(ua)) os = "Android";
  else if (/Windows/.test(ua)) os = "Windows";
  else if (/Mac OS X|Macintosh/.test(ua)) os = "macOS";
  else if (/CrOS/.test(ua)) os = "ChromeOS";
  else if (/Linux/.test(ua)) os = "Linux";

  let browser = "Lainnya";
  if (/Instagram/.test(ua)) browser = "Instagram";
  else if (/FBAN|FBAV|FB_IAB/.test(ua)) browser = "Facebook";
  else if (/TikTok|musical_ly|BytedanceWebview/i.test(ua)) browser = "TikTok";
  else if (/Line\//.test(ua)) browser = "LINE";
  else if (/SamsungBrowser/.test(ua)) browser = "Samsung Internet";
  else if (/Edg\//.test(ua)) browser = "Edge";
  else if (/OPR\/|Opera/.test(ua)) browser = "Opera";
  else if (/Firefox|FxiOS/.test(ua)) browser = "Firefox";
  else if (/Chrome|CriOS/.test(ua)) browser = "Chrome";
  else if (/Safari/.test(ua)) browser = "Safari";

  let device: DeviceInfo["device"] = "Komputer";
  if (/iPad|Tablet/.test(ua) || (os === "Android" && !/Mobile/.test(ua))) device = "Tablet";
  else if (/Mobi|iPhone|iPod|Android/.test(ua)) device = "HP";

  return { device, browser, os, bot };
}

const SOURCES: ReadonlyArray<[RegExp, string]> = [
  [/(^|\.)(whatsapp\.com|wa\.me)$/, "WhatsApp"],
  [/(^|\.)(facebook\.com|fb\.com|fb\.me|messenger\.com)$/, "Facebook"],
  [/(^|\.)instagram\.com$/, "Instagram"],
  [/(^|\.)(tiktok\.com)$/, "TikTok"],
  [/(^|\.)(t\.co|twitter\.com|x\.com)$/, "X (Twitter)"],
  [/(^|\.)(t\.me|telegram\.org)$/, "Telegram"],
  [/(^|\.)google\.[a-z.]+$/, "Google"],
  [/(^|\.)bing\.com$/, "Bing"],
  [/(^|\.)line\.me$/, "LINE"],
];

/**
 * Where a visit came from: a `utm_source`, the referring site, or the in-app
 * browser it was opened in. A visit with none of these is "Langsung" (typed,
 * bookmarked, or a link from an app that sends no referrer, such as WhatsApp).
 */
export function visitSource(options: {
  referrer: string;
  userAgent: string;
  utmSource?: string | null;
  ownHost?: string | null;
}): string {
  const utm = (options.utmSource ?? "").trim().toLowerCase();
  if (utm) {
    for (const [, label] of SOURCES) {
      if (utm.includes(label.toLowerCase().split(" ")[0])) return label;
    }
    if (utm === "wa") return "WhatsApp";
    if (utm === "fb") return "Facebook";
    if (utm === "ig") return "Instagram";
    return utm.slice(0, 40);
  }

  let host = "";
  try {
    host = options.referrer ? new URL(options.referrer).hostname.toLowerCase() : "";
  } catch {
    host = "";
  }
  const own = (options.ownHost ?? "").toLowerCase().replace(/^www\./, "");
  if (host && own && host.replace(/^www\./, "") === own) host = "";

  if (host) {
    for (const [pattern, label] of SOURCES) if (pattern.test(host)) return label;
    return host.replace(/^www\./, "").slice(0, 60);
  }

  const app = parseUserAgent(options.userAgent).browser;
  if (app === "Instagram" || app === "Facebook" || app === "TikTok" || app === "LINE") return app;
  return "Langsung";
}

/** Public pages worth counting. Admin and API paths are never recorded. */
export function isTrackedPath(path: string): boolean {
  if (!path.startsWith("/") || path.length > 200) return false;
  if (path.startsWith("/admin") || path.startsWith("/api") || path.startsWith("/_next")) return false;
  return /^\/[A-Za-z0-9\-._~/%]*$/.test(path);
}

/** A friendly name for a path in the admin list. */
export function pageLabel(path: string): string {
  if (path === "/") return "Halaman depan";
  if (path.startsWith("/arsip-ibu")) return "Arsip Privat";
  if (path.startsWith("/memory-archive")) return "Arsip Kenangan";
  if (path.startsWith("/birthday-experience")) return "Pengalaman Ulang Tahun";
  return path;
}
