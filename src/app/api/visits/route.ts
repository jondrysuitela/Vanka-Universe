import { z } from "zod";

import { ApiError, assertSafeMutation, jsonError } from "@/lib/auth/guard";
import { isTrackedPath, parseUserAgent, visitSource } from "@/lib/visits/classify";
import { recordVisit } from "@/lib/visits/repository";

/**
 * POST /api/visits — record one anonymous page view of the public site.
 *
 * Public (visitors never log in) but same-origin only (`assertSafeMutation`:
 * trusted Origin, JSON, `x-vanka-request` header). Nothing personal is kept:
 * the visitor id is a random string the browser made, and the IP address is
 * never read or stored. Location comes from Vercel's own `x-vercel-ip-*`
 * headers (absent locally). Bots, admin/API paths, and repeats of the same
 * page by the same visitor within 30 minutes are not recorded.
 *
 * Always answers 204 for a well-formed request, recorded or not, so the
 * response tells a caller nothing about the stored data.
 */

const visitSchema = z.strictObject({
  visitorId: z.string().regex(/^[A-Za-z0-9_-]{8,64}$/),
  path: z.string().min(1).max(200),
  referrer: z.string().max(500).optional().default(""),
  utmSource: z.string().max(60).optional().nullable(),
});

function header(request: Request, name: string, max: number): string | null {
  const raw = request.headers.get(name);
  if (!raw) return null;
  let value = raw;
  try {
    value = decodeURIComponent(raw);
  } catch {
    value = raw;
  }
  value = value.trim().slice(0, max);
  return value.length > 0 ? value : null;
}

export async function POST(request: Request): Promise<Response> {
  try {
    assertSafeMutation(request);

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return jsonError(400, "INVALID_JSON", "Body permintaan bukan JSON valid.");
    }
    const parsed = visitSchema.safeParse(body);
    if (!parsed.success) return jsonError(422, "VALIDATION_ERROR", "Input tidak valid.");

    const { visitorId, path, referrer, utmSource } = parsed.data;
    const userAgent = request.headers.get("user-agent") ?? "";
    const agent = parseUserAgent(userAgent);
    if (agent.bot || !isTrackedPath(path)) return new Response(null, { status: 204 });

    let ownHost: string | null = null;
    try {
      ownHost = new URL(request.url).hostname;
    } catch {
      ownHost = null;
    }

    await recordVisit({
      visitorId,
      path,
      source: visitSource({ referrer, userAgent, utmSource, ownHost }),
      country: header(request, "x-vercel-ip-country", 8),
      city: header(request, "x-vercel-ip-city", 80),
      device: agent.device,
      browser: agent.browser,
      os: agent.os,
    });
    return new Response(null, { status: 204 });
  } catch (error) {
    if (error instanceof ApiError) return error.toResponse();
    return jsonError(500, "INTERNAL_ERROR", "Terjadi kesalahan pada server.");
  }
}
