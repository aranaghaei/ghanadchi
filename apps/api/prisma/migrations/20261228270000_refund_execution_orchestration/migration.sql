CREATE TYPE "PaymentRefundExecutionJobStatus" AS ENUM (
  'BLOCKED_PROVIDER_UNCONFIRMED', 'PENDING', 'PROCESSING', 'SUCCEEDED', 'FAILED', 'MANUAL_REVIEW'
);

CREATE TABLE "payment_refund_execution_jobs" (
  "id" UUID NOT NULL,
  "refundRequestId" UUID NOT NULL,
  "status" "PaymentRefundExecutionJobStatus" NOT NULL DEFAULT 'BLOCKED_PROVIDER_UNCONFIRMED',
  "provider" "PaymentProvider" NOT NULL DEFAULT 'ZARINPAL',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "availableAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "leaseToken" UUID,
  "leaseUntil" TIMESTAMPTZ(3),
  "lastError" VARCHAR(500),
  "providerReference" VARCHAR(100),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  "completedAt" TIMESTAMPTZ(3),
  CONSTRAINT "payment_refund_execution_jobs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "payment_refund_execution_jobs_refundRequestId_fkey"
    FOREIGN KEY ("refundRequestId") REFERENCES "payment_refund_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "payment_refund_execution_jobs_attempts_nonnegative" CHECK ("attempts" >= 0),
  CONSTRAINT "payment_refund_execution_jobs_lease_pair" CHECK (("leaseToken" IS NULL) = ("leaseUntil" IS NULL))
);

CREATE UNIQUE INDEX "payment_refund_execution_jobs_refundRequestId_key"
  ON "payment_refund_execution_jobs"("refundRequestId");
CREATE INDEX "payment_refund_execution_jobs_status_availableAt_idx"
  ON "payment_refund_execution_jobs"("status", "availableAt");
CREATE INDEX "payment_refund_execution_jobs_status_leaseUntil_idx"
  ON "payment_refund_execution_jobs"("status", "leaseUntil");

-- An approved refund always has one durable execution intent. It is blocked by
-- default; no worker may dispatch it until provider API access is verified.
CREATE OR REPLACE FUNCTION create_blocked_refund_execution_job() RETURNS trigger AS $$
BEGIN
  IF NEW."status" = 'APPROVED' AND OLD."status" IS DISTINCT FROM 'APPROVED' THEN
    INSERT INTO "payment_refund_execution_jobs" ("id", "refundRequestId", "status", "lastError", "updatedAt")
    VALUES (gen_random_uuid(), NEW."id", 'BLOCKED_PROVIDER_UNCONFIRMED',
      'ZARINPAL_REFUND_API_NOT_CONFIRMED_FOR_THIS_MERCHANT', CURRENT_TIMESTAMP)
    ON CONFLICT ("refundRequestId") DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER payment_refund_approved_execution_intent
AFTER UPDATE OF "status" ON "payment_refund_requests"
FOR EACH ROW EXECUTE FUNCTION create_blocked_refund_execution_job();

-- Backfill approved refunds created before this migration.
INSERT INTO "payment_refund_execution_jobs" ("id", "refundRequestId", "status", "lastError", "updatedAt")
SELECT gen_random_uuid(), refund."id", 'BLOCKED_PROVIDER_UNCONFIRMED',
       'ZARINPAL_REFUND_API_NOT_CONFIRMED_FOR_THIS_MERCHANT', CURRENT_TIMESTAMP
FROM "payment_refund_requests" AS refund
WHERE refund."status" = 'APPROVED'
ON CONFLICT ("refundRequestId") DO NOTHING;
