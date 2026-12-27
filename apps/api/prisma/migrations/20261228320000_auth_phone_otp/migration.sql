-- One-time phone login challenges. Only token and keyed OTP hashes are stored.
CREATE TABLE "auth_phone_otp_challenges" (
  id UUID PRIMARY KEY,
  phone VARCHAR(20) NOT NULL,
  "userId" UUID NULL REFERENCES "users"(id) ON DELETE CASCADE,
  "tokenHash" CHAR(64) NOT NULL UNIQUE,
  "otpHash" CHAR(64) NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  "expiresAt" TIMESTAMPTZ(3) NOT NULL,
  "otpExpiresAt" TIMESTAMPTZ(3) NOT NULL,
  "resendAfter" TIMESTAMPTZ(3) NOT NULL,
  "consumedAt" TIMESTAMPTZ(3) NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT auth_phone_otp_token_hash_check CHECK ("tokenHash" ~ '^[0-9a-f]{64}$'),
  CONSTRAINT auth_phone_otp_code_hash_check CHECK ("otpHash" ~ '^[0-9a-f]{64}$'),
  CONSTRAINT auth_phone_otp_attempts_check CHECK (attempts BETWEEN 0 AND 5),
  CONSTRAINT auth_phone_otp_phone_check CHECK (length(btrim(phone)) BETWEEN 10 AND 16),
  CONSTRAINT auth_phone_otp_expiry_check CHECK ("otpExpiresAt" > "createdAt" AND "otpExpiresAt" <= "expiresAt")
);
CREATE INDEX auth_phone_otp_phone_created_idx
  ON "auth_phone_otp_challenges"(phone, "createdAt" DESC);
CREATE INDEX auth_phone_otp_expiry_idx
  ON "auth_phone_otp_challenges"("expiresAt")
  WHERE "consumedAt" IS NULL;
COMMENT ON TABLE "auth_phone_otp_challenges" IS
  'Short-lived, single-use Kavenegar phone-login OTP challenges; stores only HMAC hashes.';
