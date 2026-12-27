-- IAM hardening: fine-grained platform roles, MFA/TOTP, session idle/MFA/CSRF state,
-- purpose-bound OTP challenges, single-use password reset tokens, append-only security audit.

-- 1. Extend platform roles (new values are never referenced in this script).
ALTER TYPE "PlatformRole" ADD VALUE IF NOT EXISTS 'FINANCE';
ALTER TYPE "PlatformRole" ADD VALUE IF NOT EXISTS 'OPERATIONS';
ALTER TYPE "PlatformRole" ADD VALUE IF NOT EXISTS 'CONTENT_MANAGER';

-- 2. User lifecycle columns.
ALTER TABLE "users"
  ADD COLUMN "passwordChangedAt" TIMESTAMPTZ(3),
  ADD COLUMN "suspendedReason" VARCHAR(500);

-- Normalize legacy phone values to canonical 09xxxxxxxxx before enforcing format.
UPDATE "users"
SET "phone" = '0' || right(regexp_replace("phone", '\D', '', 'g'), 10)
WHERE "phone" IS NOT NULL
  AND "phone" !~ '^09[0-9]{9}$'
  AND length(regexp_replace("phone", '\D', '', 'g')) BETWEEN 10 AND 13
  AND right(regexp_replace("phone", '\D', '', 'g'), 10) ~ '^9[0-9]{9}$';

ALTER TABLE "users"
  ADD CONSTRAINT "users_phone_canonical_check"
  CHECK ("phone" IS NULL OR "phone" ~ '^09[0-9]{9}$') NOT VALID;
ALTER TABLE "users" VALIDATE CONSTRAINT "users_phone_canonical_check";

-- 3. Session idle timeout, MFA assurance, CSRF binding, revocation reason.
ALTER TABLE "user_sessions"
  ADD COLUMN "idleExpiresAt" TIMESTAMPTZ(3),
  ADD COLUMN "revokeReason" VARCHAR(120),
  ADD COLUMN "csrfTokenHash" CHAR(64),
  ADD COLUMN "mfaPending" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "mfaVerifiedAt" TIMESTAMPTZ(3),
  ADD COLUMN "stepUpVerifiedAt" TIMESTAMPTZ(3),
  ADD COLUMN "authMethod" VARCHAR(32) NOT NULL DEFAULT 'password',
  ADD COLUMN "rotatedFromId" UUID;

UPDATE "user_sessions"
SET "idleExpiresAt" = LEAST("expiresAt", GREATEST("createdAt", COALESCE("lastUsedAt", "createdAt")) + INTERVAL '30 minutes')
WHERE "idleExpiresAt" IS NULL;

ALTER TABLE "user_sessions" ALTER COLUMN "idleExpiresAt" SET NOT NULL;

ALTER TABLE "user_sessions"
  ADD CONSTRAINT "user_sessions_idle_expiry_check"
  CHECK ("idleExpiresAt" <= "expiresAt") NOT VALID,
  ADD CONSTRAINT "user_sessions_csrf_hash_check"
  CHECK ("csrfTokenHash" IS NULL OR "csrfTokenHash" ~ '^[0-9a-f]{64}$') NOT VALID;
ALTER TABLE "user_sessions" VALIDATE CONSTRAINT "user_sessions_idle_expiry_check";
ALTER TABLE "user_sessions" VALIDATE CONSTRAINT "user_sessions_csrf_hash_check";

CREATE INDEX "user_sessions_userId_revokedAt_idleExpiresAt_idx"
  ON "user_sessions"("userId", "revokedAt", "idleExpiresAt");

-- 4. OTP challenges: purpose binding, attempt/delivery audit metadata, IP hash.
ALTER TABLE "auth_phone_otp_challenges"
  ADD COLUMN "purpose" VARCHAR(32) NOT NULL DEFAULT 'LOGIN',
  ADD COLUMN "consumedReason" VARCHAR(64),
  ADD COLUMN "deliveryFailedAt" TIMESTAMPTZ(3),
  ADD COLUMN "ipHash" CHAR(64);

-- Normalize legacy challenge phones if needed (length check allows 10..16 chars).
UPDATE "auth_phone_otp_challenges"
SET "phone" = '0' || right(regexp_replace("phone", '\D', '', 'g'), 10)
WHERE length(regexp_replace("phone", '\D', '', 'g')) BETWEEN 10 AND 13
  AND right(regexp_replace("phone", '\D', '', 'g'), 10) ~ '^9[0-9]{9}$';

ALTER TABLE "auth_phone_otp_challenges"
  ADD CONSTRAINT "auth_phone_otp_purpose_check"
  CHECK ("purpose" IN ('LOGIN', 'REGISTER', 'PASSWORD_RESET', 'PHONE_VERIFY')) NOT VALID,
  ADD CONSTRAINT "auth_phone_otp_phone_canonical_check"
  CHECK ("phone" ~ '^09[0-9]{9}$') NOT VALID,
  ADD CONSTRAINT "auth_phone_otp_ip_hash_check"
  CHECK ("ipHash" IS NULL OR "ipHash" ~ '^[0-9a-f]{64}$') NOT VALID;
ALTER TABLE "auth_phone_otp_challenges" VALIDATE CONSTRAINT "auth_phone_otp_purpose_check";
ALTER TABLE "auth_phone_otp_challenges" VALIDATE CONSTRAINT "auth_phone_otp_phone_canonical_check";
ALTER TABLE "auth_phone_otp_challenges" VALIDATE CONSTRAINT "auth_phone_otp_ip_hash_check";

DROP INDEX IF EXISTS "auth_phone_otp_phone_created_idx";
CREATE INDEX "auth_phone_otp_phone_purpose_created_idx"
  ON "auth_phone_otp_challenges"("phone", "purpose", "createdAt");

-- 5. TOTP credentials (AES-256-GCM ciphertext envelope, replay step guard).
CREATE TABLE "user_totp_credentials" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "userId" UUID NOT NULL,
  "secretCiphertext" TEXT NOT NULL,
  "status" VARCHAR(16) NOT NULL DEFAULT 'PENDING',
  "lastUsedStep" BIGINT,
  "verifiedAt" TIMESTAMPTZ(3),
  "revokedAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "user_totp_credentials_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "user_totp_credentials_status_check" CHECK ("status" IN ('PENDING', 'ACTIVE', 'DISABLED')),
  CONSTRAINT "user_totp_credentials_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "user_totp_credentials_userId_key" ON "user_totp_credentials"("userId");
CREATE INDEX "user_totp_credentials_status_idx" ON "user_totp_credentials"("status");

-- 6. Single-use MFA recovery codes (keyed hash only).
CREATE TABLE "mfa_recovery_codes" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "userId" UUID NOT NULL,
  "codeHash" CHAR(64) NOT NULL,
  "consumedAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "mfa_recovery_codes_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "mfa_recovery_codes_hash_check" CHECK ("codeHash" ~ '^[0-9a-f]{64}$'),
  CONSTRAINT "mfa_recovery_codes_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "mfa_recovery_codes_codeHash_key" ON "mfa_recovery_codes"("codeHash");
CREATE INDEX "mfa_recovery_codes_userId_consumedAt_idx" ON "mfa_recovery_codes"("userId", "consumedAt");

-- 7. Single-use password reset tokens (hash only).
CREATE TABLE "password_reset_tokens" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "userId" UUID,
  "purpose" VARCHAR(32) NOT NULL DEFAULT 'PASSWORD_RESET',
  "tokenHash" CHAR(64) NOT NULL,
  "ipHash" CHAR(64),
  "expiresAt" TIMESTAMPTZ(3) NOT NULL,
  "consumedAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "password_reset_tokens_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "password_reset_tokens_purpose_check" CHECK ("purpose" IN ('PASSWORD_RESET')),
  CONSTRAINT "password_reset_tokens_hash_check" CHECK ("tokenHash" ~ '^[0-9a-f]{64}$'),
  CONSTRAINT "password_reset_tokens_ip_hash_check" CHECK ("ipHash" IS NULL OR "ipHash" ~ '^[0-9a-f]{64}$'),
  CONSTRAINT "password_reset_tokens_expiry_check" CHECK ("expiresAt" > "createdAt"),
  CONSTRAINT "password_reset_tokens_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "password_reset_tokens_tokenHash_key" ON "password_reset_tokens"("tokenHash");
CREATE INDEX "password_reset_tokens_userId_consumedAt_idx" ON "password_reset_tokens"("userId", "consumedAt");
CREATE INDEX "password_reset_tokens_expiresAt_idx" ON "password_reset_tokens"("expiresAt");

-- 8. Append-only security audit trail protected by database triggers.
CREATE TABLE "security_audit_events" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "occurredAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "eventType" VARCHAR(80) NOT NULL,
  "outcome" VARCHAR(16) NOT NULL,
  "actorUserId" UUID,
  "subjectUserId" UUID,
  "sessionId" UUID,
  "ipHash" CHAR(64),
  "userAgent" VARCHAR(500),
  "metadata" JSONB NOT NULL DEFAULT '{}',
  "requestId" VARCHAR(64),
  CONSTRAINT "security_audit_events_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "security_audit_events_outcome_check" CHECK ("outcome" IN ('SUCCESS', 'FAILURE')),
  CONSTRAINT "security_audit_events_ip_hash_check" CHECK ("ipHash" IS NULL OR "ipHash" ~ '^[0-9a-f]{64}$'),
  CONSTRAINT "security_audit_events_actorUserId_fkey"
    FOREIGN KEY ("actorUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "security_audit_events_occurredAt_idx" ON "security_audit_events"("occurredAt");
CREATE INDEX "security_audit_events_actorUserId_occurredAt_idx" ON "security_audit_events"("actorUserId", "occurredAt");
CREATE INDEX "security_audit_events_subjectUserId_occurredAt_idx" ON "security_audit_events"("subjectUserId", "occurredAt");
CREATE INDEX "security_audit_events_eventType_occurredAt_idx" ON "security_audit_events"("eventType", "occurredAt");

CREATE OR REPLACE FUNCTION "prevent_security_audit_mutation"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'security_audit_events is append-only: % is forbidden', TG_OP USING ERRCODE = '55000';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "security_audit_events_no_update_delete"
  BEFORE UPDATE OR DELETE ON "security_audit_events"
  FOR EACH ROW EXECUTE FUNCTION "prevent_security_audit_mutation"();

CREATE TRIGGER "security_audit_events_no_truncate"
  BEFORE TRUNCATE ON "security_audit_events"
  FOR EACH STATEMENT EXECUTE FUNCTION "prevent_security_audit_mutation"();
