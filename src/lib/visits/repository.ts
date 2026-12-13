import { getPool } from "@/lib/db";

/**
 * Server-only access to `site_visits` (draft migration
 * `db/draft_migration_4g48_site_visits.sql`). Until it runs, the table is
 * missing (PostgreSQL 42P01): recording is skipped, and reading raises
 * `VisitsNotMigratedError` so the admin page can say so instead of showing an
 * empty list that looks like "no visitors".
 */

export class VisitsNotMigratedError extends Error {
  constructor() {
    super("site_visits table is missing (migration 4g48 not applied)");
    this.name = "VisitsNotMigratedError";
  }
}

function isMissingTable(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: unknown }).code === "42P01"
  );
}

export interface VisitRecord {
  visitorId: string;
  path: string;
  source: string;
  country: string | null;
  city: string | null;
  device: string;
  browser: string;
  os: string;
}

/** Minutes within which the same visitor opening the same page counts once. */
export const REPEAT_WINDOW_MINUTES = 30;

/**
 * Store one visit, unless the same visitor opened the same page within
 * `REPEAT_WINDOW_MINUTES` (a reload or back-and-forth is not a new visit).
 * Returns false when skipped, or when the table does not exist yet.
 */
export async function recordVisit(visit: VisitRecord): Promise<boolean> {
  try {
    const { rows } = await getPool().query<{ id: string }>(
      `INSERT INTO site_visits (visitor_id, path, source, country, city, device, browser, os)
       SELECT $1, $2, $3, $4, $5, $6, $7, $8
        WHERE NOT EXISTS (
          SELECT 1 FROM site_visits
           WHERE visitor_id = $1 AND path = $2
             AND visited_at > now() - make_interval(mins => $9)
        )
       RETURNING id`,
      [
        visit.visitorId,
        visit.path,
        visit.source,
        visit.country,
        visit.city,
        visit.device,
        visit.browser,
        visit.os,
        REPEAT_WINDOW_MINUTES,
      ],
    );
    return rows.length > 0;
  } catch (error) {
    if (isMissingTable(error)) return false;
    throw error;
  }
}

export interface VisitRow {
  visitedAt: string;
  visitorId: string;
  path: string;
  source: string;
  country: string | null;
  city: string | null;
  device: string;
  browser: string;
  os: string;
}

export interface CountRow {
  label: string;
  count: number;
}

export interface VisitStats {
  days: number;
  totals: { visits: number; visitors: number; today: number; todayVisitors: number };
  pages: CountRow[];
  sources: CountRow[];
  places: CountRow[];
  devices: CountRow[];
  recent: VisitRow[];
}

const TOP = 6;

/** Totals, top lists and the latest visits for the last `days` days. */
export async function selectVisitStats(days: number, recentLimit = 150): Promise<VisitStats> {
  const pool = getPool();
  const since = `visited_at > now() - make_interval(days => $1)`;
  try {
    const [totals, pages, sources, places, devices, recent] = await Promise.all([
      pool.query<{ visits: string; visitors: string; today: string; today_visitors: string }>(
        `SELECT count(*) AS visits,
                count(DISTINCT visitor_id) AS visitors,
                count(*) FILTER (WHERE visited_at > now() - interval '24 hours') AS today,
                count(DISTINCT visitor_id) FILTER (WHERE visited_at > now() - interval '24 hours') AS today_visitors
           FROM site_visits WHERE ${since}`,
        [days],
      ),
      pool.query<{ label: string; count: string }>(
        `SELECT path AS label, count(*) AS count FROM site_visits WHERE ${since}
          GROUP BY path ORDER BY count DESC LIMIT ${TOP}`,
        [days],
      ),
      pool.query<{ label: string; count: string }>(
        `SELECT source AS label, count(*) AS count FROM site_visits WHERE ${since}
          GROUP BY source ORDER BY count DESC LIMIT ${TOP}`,
        [days],
      ),
      pool.query<{ label: string; count: string }>(
        `SELECT coalesce(nullif(city, '') || ', ', '') || coalesce(country, '?') AS label,
                count(*) AS count
           FROM site_visits WHERE ${since}
          GROUP BY 1 ORDER BY count DESC LIMIT ${TOP}`,
        [days],
      ),
      pool.query<{ label: string; count: string }>(
        `SELECT device || ' · ' || browser AS label, count(*) AS count FROM site_visits
          WHERE ${since} GROUP BY 1 ORDER BY count DESC LIMIT ${TOP}`,
        [days],
      ),
      pool.query<{
        visited_at: string | Date;
        visitor_id: string;
        path: string;
        source: string;
        country: string | null;
        city: string | null;
        device: string;
        browser: string;
        os: string;
      }>(
        `SELECT visited_at, visitor_id, path, source, country, city, device, browser, os
           FROM site_visits WHERE ${since}
          ORDER BY visited_at DESC LIMIT $2`,
        [days, recentLimit],
      ),
    ]);

    const counts = (rows: Array<{ label: string; count: string }>): CountRow[] =>
      rows.map((row) => ({ label: row.label, count: Number(row.count) }));
    const t = totals.rows[0];
    return {
      days,
      totals: {
        visits: Number(t?.visits ?? 0),
        visitors: Number(t?.visitors ?? 0),
        today: Number(t?.today ?? 0),
        todayVisitors: Number(t?.today_visitors ?? 0),
      },
      pages: counts(pages.rows),
      sources: counts(sources.rows),
      places: counts(places.rows),
      devices: counts(devices.rows),
      recent: recent.rows.map((row) => ({
        visitedAt: new Date(row.visited_at).toISOString(),
        visitorId: row.visitor_id,
        path: row.path,
        source: row.source,
        country: row.country,
        city: row.city,
        device: row.device,
        browser: row.browser,
        os: row.os,
      })),
    };
  } catch (error) {
    if (isMissingTable(error)) throw new VisitsNotMigratedError();
    throw error;
  }
}
