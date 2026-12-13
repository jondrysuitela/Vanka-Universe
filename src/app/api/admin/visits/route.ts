import { ApiError, jsonError, jsonOk, requireRole, requireSession } from "@/lib/auth/guard";
import { PRIVATE_ARCHIVE_ROLES } from "@/lib/archive/policy";
import { VisitsNotMigratedError, selectVisitStats } from "@/lib/visits/repository";

/**
 * GET /api/admin/visits?days=30 — visitor statistics for the admin
 * "Pengunjung" page. Requires an admin session with an operator role
 * (owner/admin). `days` is clamped to 1–365.
 */
export async function GET(request: Request): Promise<Response> {
  try {
    const { admin } = await requireSession(request);
    requireRole(admin, PRIVATE_ARCHIVE_ROLES);

    const raw = Number(new URL(request.url).searchParams.get("days") ?? "30");
    const days = Number.isFinite(raw) ? Math.min(365, Math.max(1, Math.round(raw))) : 30;
    return jsonOk(await selectVisitStats(days));
  } catch (error) {
    if (error instanceof ApiError) return error.toResponse();
    if (error instanceof VisitsNotMigratedError) {
      return jsonError(
        503,
        "VISITS_NOT_MIGRATED",
        "Catatan pengunjung belum tersedia di database (migrasi 4g48 belum dijalankan).",
      );
    }
    return jsonError(500, "INTERNAL_ERROR", "Terjadi kesalahan pada server.");
  }
}
