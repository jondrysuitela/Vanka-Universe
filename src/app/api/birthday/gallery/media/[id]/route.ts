import { ApiError, jsonError } from "@/lib/auth/guard";
import {
  BirthdayGalleryUnavailableError,
  isMediaPubliclyRevealed,
} from "@/lib/birthday/gallery/repository";
import { PUBLIC_REVEALED, serveMedia } from "@/lib/media/http-response";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface RouteContext {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/birthday/gallery/media/[id] — stream ONE birthday-gallery file to the
 * PUBLIC, but ONLY after that file's cycle has been revealed.
 *
 * Guarantees:
 *  - No admin session is accepted or required here. Access is decided purely by
 *    the reveal rule, so a session cookie grants nothing.
 *  - The id MUST belong to a READY media whose upload time falls in an
 *    already-revealed cycle. Everything else is a 404 (not 403), so the route
 *    never confirms the existence of not-yet-public media.
 *  - Bytes come from the shared `MediaStore` (`serveMedia`); nothing is served
 *    from `public/`.
 *
 * Range requests are supported so the browser can seek a video, with the same
 * MIME/status/incremental semantics as the admin media route.
 */
export async function GET(request: Request, ctx: RouteContext): Promise<Response> {
  try {
    const { id } = await ctx.params;
    if (!UUID_RE.test(id)) {
      return jsonError(400, "INVALID_ID", "ID media tidak valid.");
    }

    const revealed = await isMediaPubliclyRevealed(id, new Date());
    if (!revealed) {
      return jsonError(404, "NOT_FOUND", "Media tidak ditemukan.");
    }

    // 304 / 206 (only the requested bytes) / 200; see `serveMedia`.
    const response = await serveMedia(request, id, PUBLIC_REVEALED);
    return response ?? jsonError(404, "NOT_FOUND", "Media tidak ditemukan.");
  } catch (error) {
    if (error instanceof ApiError) return error.toResponse();
    if (error instanceof BirthdayGalleryUnavailableError) {
      return jsonError(
        503,
        "GALLERY_NOT_MIGRATED",
        "Penyimpanan media belum siap; galeri ulang tahun tidak dapat dibaca.",
      );
    }
    return jsonError(500, "INTERNAL_ERROR", "Terjadi kesalahan pada server.");
  }
}
