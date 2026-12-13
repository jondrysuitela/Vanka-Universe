-- ============================================================================
-- 4G.48 — site_visits: who visited the public site (anonymous)
-- ============================================================================
-- STATUS: DRAFT / BELUM DIJALANKAN.
--
-- WHY:
--   The admin wants to see who visits Vanka Universe. Visitors never log in,
--   so a visit is recorded anonymously: a random id the browser keeps in
--   localStorage (no IP address, no name, no cookie), the page, the rough
--   location Vercel derives from the request, the device/browser, and where
--   the visit came from (WhatsApp, Facebook, Google, ...).
--
-- WHAT:
--   One table plus two indexes. Until this runs, the site keeps working:
--   recording a visit is skipped silently and the admin "Pengunjung" page says
--   the migration is missing. Safe to run more than once.
-- ============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS site_visits (
  id          BIGSERIAL PRIMARY KEY,
  visited_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  visitor_id  TEXT NOT NULL CHECK (char_length(visitor_id) BETWEEN 8 AND 64),
  path        TEXT NOT NULL CHECK (char_length(path) BETWEEN 1 AND 200),
  source      TEXT NOT NULL CHECK (char_length(source) BETWEEN 1 AND 80),
  country     TEXT CHECK (country IS NULL OR char_length(country) <= 8),
  city        TEXT CHECK (city IS NULL OR char_length(city) <= 80),
  device      TEXT NOT NULL CHECK (char_length(device) <= 20),
  browser     TEXT NOT NULL CHECK (char_length(browser) <= 30),
  os          TEXT NOT NULL CHECK (char_length(os) <= 30)
);

CREATE INDEX IF NOT EXISTS idx_site_visits_time
  ON site_visits(visited_at DESC);

-- Used to skip a repeat of the same page by the same visitor within 30 minutes.
CREATE INDEX IF NOT EXISTS idx_site_visits_visitor_path_time
  ON site_visits(visitor_id, path, visited_at DESC);

-- Verify inside the same transaction.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.tables
     WHERE table_schema = 'public' AND table_name = 'site_visits'
  ) THEN
    RAISE EXCEPTION 'VERIFY: tabel site_visits belum ada';
  END IF;
END $$;

COMMIT;
