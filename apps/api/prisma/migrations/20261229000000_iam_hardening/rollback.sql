-- Reversible down-migration for 20261229000000_iam_hardening.
-- Run manually inside a maintenance window with psql (Prisma does not auto-run rollback.sql).
-- WARNING: removes stored TOTP secrets, recovery codes and password reset tokens created after migration.
-- Note: PostgreSQL enum values added via ALTER TYPE ADD VALUE are intentionally retained because
-- removing enum labels requires recreating the enum and rewriting dependent columns; they are harmless
-- unused labels once code no longer assigns them.

DROP TRIGGER IF EXISTS "security_audit_events_no_truncate" ON "security_audit_events";
DROP TRIGGER IF EXISTS "security_audit_events_no_update_delete" ON "security_audit_events";
DROP FUNCTION IF EXISTS "prevent_security_audit_mutation"();

DROP TABLE IF EXISTS "security_audit_events";
DROP TABLE IF EXISTS "password_reset_tokens";
DROP TABLE IF EXISTS "mfa_recovery_codes";
DROP TABLE IF EXISTS "user_totp_credentials";

DROP INDEX IF EXISTS "auth_phone_otp_phone_purpose_created_idx";
CREATE INDEX IF NOT EXISTS "auth_phone_otp_phone_created_idx"
  ON "auth_phone_otp_challenges"("phone", "createdAt" DESC);

ALTER TABLE "auth_phone_otp_challenges"
  DROP CONSTRAINT IF EXISTS "auth_phone_otp_purpose_check",
  DROP CONSTRAINT IF EXISTS "auth_phone_otp_phone_canonical_check",
  DROP CONSTRAINT IF EXISTS "auth_phone_otp_ip_hash_check",
  DROP COLUMN IF EXISTS "purpose",
  DROP COLUMN IF EXISTS "consumedReason",
  DROP COLUMN IF EXISTS "deliveryFailedAt",
  DROP COLUMN IF EXISTS "ipHash";

DROP INDEX IF EXISTS "user_sessions_userId_revokedAt_idleExpiresAt_idx";
ALTER TABLE "user_sessions"
  DROP CONSTRAINT IF EXISTS "user_sessions_idle_expiry_check",
  DROP CONSTRAINT IF EXISTS "user_sessions_csrf_hash_check",
  DROP COLUMN IF EXISTS "idleExpiresAt",
  DROP COLUMN IF EXISTS "revokeReason",
  DROP COLUMN IF EXISTS "csrfTokenHash",
  DROP COLUMN IF EXISTS "mfaPending",
  DROP COLUMN IF EXISTS "mfaVerifiedAt",
  DROP COLUMN IF EXISTS "stepUpVerifiedAt",
  DROP COLUMN IF EXISTS "authMethod",
  DROP COLUMN IF EXISTS "rotatedFromId";

ALTER TABLE "users"
  DROP CONSTRAINT IF EXISTS "users_phone_canonical_check",
  DROP COLUMN IF EXISTS "passwordChangedAt",
  DROP COLUMN IF EXISTS "suspendedReason";
