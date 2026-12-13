-- ============================================================================
-- 4G.47 — login_attempts.ip_address may be NULL
-- ============================================================================
-- STATUS: DRAFT / BELUM DIJALANKAN.
--
-- WHY:
--   The rate limiter (`src/lib/auth/rate-limit.ts`) stores an attempt with
--   `ip_address = NULL` when no trusted proxy header names the client IP, and
--   counts it in a per-email bucket. Migration 4C.2a declares the column
--   nullable, but a `login_attempts` table created before it kept
--   `ip_address NOT NULL` (`CREATE TABLE IF NOT EXISTS` never changes an
--   existing table). On such a database every login without a trusted IP fails
--   with 500: `null value in column "ip_address" of relation "login_attempts"
--   violates not-null constraint` (seen on local `next dev`, 2026-12-13).
--
-- WHAT:
--   Drops the NOT NULL constraint and adds the partial index 4C.2a expects.
--   No row changes. Safe to run more than once.
-- ============================================================================

BEGIN;

ALTER TABLE login_attempts ALTER COLUMN ip_address DROP NOT NULL;

CREATE INDEX IF NOT EXISTS idx_login_attempts_email_null_ip_time
  ON login_attempts(email, attempted_at DESC)
  WHERE ip_address IS NULL;

-- Verify inside the same transaction.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
     WHERE table_schema = 'public'
       AND table_name = 'login_attempts'
       AND column_name = 'ip_address'
       AND is_nullable = 'NO'
  ) THEN
    RAISE EXCEPTION 'VERIFY: login_attempts.ip_address masih NOT NULL';
  END IF;
END $$;

COMMIT;
