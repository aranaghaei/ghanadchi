CREATE TYPE "PaymentReconciliationJobStatus" AS ENUM (
  'PENDING', 'PROCESSING', 'COMPLETED', 'MANUAL_REVIEW', 'DEAD_LETTER'
);

CREATE TABLE "payment_reconciliation_jobs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "attemptId" UUID NOT NULL,
  "status" "PaymentReconciliationJobStatus" NOT NULL DEFAULT 'PENDING',
  "availableAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "leaseToken" VARCHAR(64),
  "leaseUntil" TIMESTAMPTZ(3),
  "providerReferenceId" VARCHAR(80),
  "tries" INTEGER NOT NULL DEFAULT 0,
  "lastError" VARCHAR(500),
  "completedAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "payment_reconciliation_jobs_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "payment_reconciliation_jobs_attemptId_key" UNIQUE ("attemptId"),
  CONSTRAINT "payment_reconciliation_jobs_attemptId_fkey"
    FOREIGN KEY ("attemptId") REFERENCES "payment_attempts"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "payment_reconciliation_jobs_tries_check" CHECK ("tries" >= 0)
);
CREATE INDEX "payment_reconciliation_jobs_status_availableAt_idx"
  ON "payment_reconciliation_jobs"("status", "availableAt");
CREATE INDEX "payment_reconciliation_jobs_status_leaseUntil_idx"
  ON "payment_reconciliation_jobs"("status", "leaseUntil");
