import { ApiError, jsonError } from "@/lib/auth/guard";
import { describeArchiveAccessError } from "@/lib/archive/access/error-mapping";
import {
  readArchiveAccessToken,
  validateArchiveAccessSession,
} from "@/lib/archive/access/session";
import {
  GalleryNotMigratedError,
  selectGallery,
} from "@/lib/archive/gallery-repository";
import { PRIVATE_REVALIDATE, serveMedia } from "@/lib/media/http-response";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/archive/experience/media/[id] — stream ONE private media file to a
 * VISITOR with a valid archive access session.
 *
 * Isolation guarantees:
 *  - The ADMIN session cookie grants nothing here; only the visitor session is
 *    checked, and this route never calls the admin guards/roles.
 *  - The id MUST belong to the archive's own intro or gallery. A visitor session
 *    can therefore never read arbitrary media, even with a valid PIN.
 *  - Bytes come from the shared `MediaStore` (`serveMedia`); no storage
 *    driver is changed and nothing is served from `public/`.
 *  - `access_version` revocation is enforced by session validation on every
 *    request, so a PIN change invalidates stale cookies immediately.
 *
 * Range requests are supported so the browser can seek the intro video, with
 * the same MIME/status/incremental semantics as the admin media route.
 */
export async function GET(request: Request, ctx: RouteContext): Promise<Response> {
  try {
    const token = readArchiveAccessToken(request);
    const session = await validateArchiveAccessSession(token);
    if (!session) {
      return jsonError(401, "UNAUTHORIZED", "Sesi arsip tidak valid atau telah berakhir.");
    }

    const { id } = await ctx.params;
    if (!UUID_RE.test(id)) {
      return jsonError(400, "INVALID_ID", "ID media tidak valid.");
    }

    // Allowlist: only media that the archive actually references is readable.
    const gallery = await selectGallery();
    const allowed = new Set<string>();
    if (gallery.introMediaId) allowed.add(gallery.introMediaId);
    for (const photo of gallery.photos) allowed.add(photo.mediaId);
    for (const video of gallery.videos) allowed.add(video.mediaId);
    if (!allowed.has(id)) {
      // 404 (not 403): do not confirm the existence of unrelated media.
      return jsonError(404, "NOT_FOUND", "Media tidak ditemukan.");
    }

    // 304 / 206 (only the requested bytes) / 200; see `serveMedia`.
    const response = await serveMedia(request, id, PRIVATE_REVALIDATE);
    return response ?? jsonError(404, "NOT_FOUND", "Media tidak ditemukan.");
  } catch (error) {
    if (error instanceof ApiError) return error.toResponse();
    if (error instanceof GalleryNotMigratedError) {
      return jsonError(
        503,
        "GALLERY_NOT_MIGRATED",
        "Galeri arsip belum tersedia di database (migrasi 4g39 belum dijalankan).",
      );
    }
    const descriptor = describeArchiveAccessError(error);
    if (descriptor) return jsonError(descriptor.status, descriptor.code, descriptor.message);
    return jsonError(500, "INTERNAL_ERROR", "Terjadi kesalahan pada server.");
  }
}
