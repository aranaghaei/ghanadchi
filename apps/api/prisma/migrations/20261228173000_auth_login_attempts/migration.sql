-- Durable, privacy-preserving login throttling buckets. Keys are SHA-256 hashes,
-- never raw email addresses, phone numbers, or IP addresses.
CREATE TABLE "auth_login_attempts" (
    "bucketKey" VARCHAR(64) NOT NULL,
    "windowStartedAt" TIMESTAMP(3) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "auth_login_attempts_pkey" PRIMARY KEY ("bucketKey"),
    CONSTRAINT "auth_login_attempts_attempts_nonnegative_check" CHECK ("attempts" >= 0)
);

CREATE INDEX "auth_login_attempts_updatedAt_idx" ON "auth_login_attempts"("updatedAt");
