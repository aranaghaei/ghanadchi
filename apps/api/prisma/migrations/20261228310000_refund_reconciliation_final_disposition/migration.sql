-- Phase 23: final internal disposition for the refund reconciliation control chain.
-- This ledger does not settle refunds or mutate financial state.
CREATE TYPE "RefundReconciliationDispositionDecision" AS ENUM ('FINAL_RECONCILED', 'HOLD', 'ESCALATE');

CREATE TABLE "payment_refund_reconciliation_dispositions" (
  "id" UUID NOT NULL,
  "evidenceId" UUID NOT NULL,
  "actorUserId" UUID NOT NULL,
  "decision" "RefundReconciliationDispositionDecision" NOT NULL,
  "reason" VARCHAR(1000) NOT NULL,
  "idempotencyKey" VARCHAR(120) NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "payment_refund_reconciliation_dispositions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "payment_refund_reconciliation_dispositions_evidenceId_key" UNIQUE ("evidenceId"),
  CONSTRAINT "payment_refund_reconciliation_dispositions_idempotencyKey_key" UNIQUE ("idempotencyKey"),
  CONSTRAINT "payment_refund_reconciliation_dispositions_evidenceId_fkey"
    FOREIGN KEY ("evidenceId") REFERENCES "payment_refund_reconciliation_evidence"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "payment_refund_reconciliation_dispositions_reason_check" CHECK (length(btrim("reason")) >= 10)
);

CREATE INDEX "payment_refund_reconciliation_dispositions_actorUserId_createdAt_idx"
  ON "payment_refund_reconciliation_dispositions"("actorUserId", "createdAt");

CREATE OR REPLACE FUNCTION enforce_refund_reconciliation_disposition()
RETURNS TRIGGER AS $$
DECLARE
  evidence_row RECORD;
  review_row RECORD;
  match_row RECORD;
  refund_row RECORD;
  job_row RECORD;
BEGIN
  SELECT * INTO evidence_row FROM "payment_refund_reconciliation_evidence"
    WHERE "id" = NEW."evidenceId" FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Refund reconciliation evidence not found'; END IF;
  SELECT * INTO review_row FROM "payment_refund_reconciliation_reviews"
    WHERE "evidenceId" = NEW."evidenceId" FOR SHARE;
  IF NOT FOUND OR review_row."decision" <> 'ACCEPTED' THEN
    RAISE EXCEPTION 'Independent evidence acceptance is required';
  END IF;
  SELECT * INTO match_row FROM "payment_refund_reconciliation_matches"
    WHERE "evidenceId" = NEW."evidenceId" FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Financial matching is required'; END IF;
  IF NEW."decision" = 'FINAL_RECONCILED' AND match_row."decision" <> 'MATCHED' THEN
    RAISE EXCEPTION 'FINAL_RECONCILED requires MATCHED financial assessment';
  END IF;

  SELECT * INTO job_row FROM "payment_refund_execution_jobs"
    WHERE "id" = evidence_row."executionJobId" FOR SHARE;
  SELECT * INTO refund_row FROM "payment_refund_requests"
    WHERE "id" = job_row."refundRequestId" FOR SHARE;
  IF job_row."status" <> 'MANUAL_REVIEW' OR refund_row."status" <> 'MANUAL_REVIEW' THEN
    RAISE EXCEPTION 'Refund must remain under manual review';
  END IF;
  IF NEW."actorUserId" IN (
    evidence_row."actorUserId", review_row."actorUserId", match_row."actorUserId",
    refund_row."requestedByUserId", refund_row."decidedByUserId"
  ) THEN
    RAISE EXCEPTION 'Disposition officer must be independent from all prior participants';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "payment_refund_reconciliation_dispositions_validate"
BEFORE INSERT ON "payment_refund_reconciliation_dispositions"
FOR EACH ROW EXECUTE FUNCTION enforce_refund_reconciliation_disposition();

CREATE OR REPLACE FUNCTION prevent_refund_reconciliation_disposition_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Refund reconciliation dispositions are append-only';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "payment_refund_reconciliation_dispositions_immutable"
BEFORE UPDATE OR DELETE ON "payment_refund_reconciliation_dispositions"
FOR EACH ROW EXECUTE FUNCTION prevent_refund_reconciliation_disposition_mutation();
