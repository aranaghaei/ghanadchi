CREATE TYPE "RefundEvidenceSource" AS ENUM (
  'PROVIDER_DASHBOARD', 'PROVIDER_SUPPORT_CASE', 'BANK_STATEMENT', 'OTHER'
);

CREATE TYPE "RefundProviderObservation" AS ENUM (
  'REFUNDED', 'NOT_REFUNDED', 'UNKNOWN'
);

CREATE TABLE "payment_refund_reconciliation_evidence" (
  "id" UUID NOT NULL,
  "executionJobId" UUID NOT NULL,
  "actorUserId" UUID NOT NULL,
  "source" "RefundEvidenceSource" NOT NULL,
  "observation" "RefundProviderObservation" NOT NULL,
  "evidenceReference" VARCHAR(160) NOT NULL,
  "reason" VARCHAR(1000) NOT NULL,
  "idempotencyKey" VARCHAR(120) NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "payment_refund_reconciliation_evidence_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "payment_refund_reconciliation_evidence_job_fkey"
    FOREIGN KEY ("executionJobId") REFERENCES "payment_refund_execution_jobs"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "payment_refund_reconciliation_evidence_reference_nonempty"
    CHECK (length(trim("evidenceReference")) > 0),
  CONSTRAINT "payment_refund_reconciliation_evidence_reason_nonempty"
    CHECK (length(trim("reason")) >= 10)
);

CREATE UNIQUE INDEX "payment_refund_reconciliation_evidence_idempotencyKey_key"
  ON "payment_refund_reconciliation_evidence"("idempotencyKey");
CREATE INDEX "payment_refund_reconciliation_evidence_job_created_idx"
  ON "payment_refund_reconciliation_evidence"("executionJobId", "createdAt");
CREATE INDEX "payment_refund_reconciliation_evidence_actor_created_idx"
  ON "payment_refund_reconciliation_evidence"("actorUserId", "createdAt");

-- Database-level append-only protection for the evidence ledger.
CREATE OR REPLACE FUNCTION prevent_refund_evidence_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'payment refund reconciliation evidence is append-only';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER payment_refund_reconciliation_evidence_no_update
BEFORE UPDATE OR DELETE ON "payment_refund_reconciliation_evidence"
FOR EACH ROW EXECUTE FUNCTION prevent_refund_evidence_mutation();
