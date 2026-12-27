-- Phase 22: independent financial-field matching for accepted refund evidence.
-- This ledger is an operational assessment only; it never settles or mutates a refund.
CREATE TYPE "RefundReconciliationMatchDecision" AS ENUM ('MATCHED', 'MISMATCH', 'NEEDS_REVIEW');

CREATE TABLE "payment_refund_reconciliation_matches" (
  "id" UUID NOT NULL,
  "evidenceId" UUID NOT NULL,
  "actorUserId" UUID NOT NULL,
  "observedAmountRials" BIGINT NOT NULL,
  "currency" VARCHAR(3) NOT NULL,
  "providerReference" VARCHAR(100) NOT NULL,
  "decision" "RefundReconciliationMatchDecision" NOT NULL,
  "reason" VARCHAR(1000) NOT NULL,
  "idempotencyKey" VARCHAR(120) NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "payment_refund_reconciliation_matches_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "payment_refund_reconciliation_matches_evidenceId_key" UNIQUE ("evidenceId"),
  CONSTRAINT "payment_refund_reconciliation_matches_idempotencyKey_key" UNIQUE ("idempotencyKey"),
  CONSTRAINT "payment_refund_reconciliation_matches_evidenceId_fkey"
    FOREIGN KEY ("evidenceId") REFERENCES "payment_refund_reconciliation_evidence"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "payment_refund_reconciliation_matches_amount_check" CHECK ("observedAmountRials" > 0),
  CONSTRAINT "payment_refund_reconciliation_matches_currency_check" CHECK ("currency" ~ '^[A-Z]{3}$'),
  CONSTRAINT "payment_refund_reconciliation_matches_reference_check" CHECK (length(btrim("providerReference")) BETWEEN 3 AND 100),
  CONSTRAINT "payment_refund_reconciliation_matches_reason_check" CHECK (length(btrim("reason")) >= 10)
);

CREATE INDEX "payment_refund_reconciliation_matches_actorUserId_createdAt_idx"
  ON "payment_refund_reconciliation_matches"("actorUserId", "createdAt");

CREATE OR REPLACE FUNCTION enforce_refund_reconciliation_match()
RETURNS TRIGGER AS $$
DECLARE
  evidence_row RECORD;
  review_row RECORD;
  refund_row RECORD;
  job_row RECORD;
  amount_matches BOOLEAN;
BEGIN
  SELECT e.*, j."status" AS job_status, j."refundRequestId"
    INTO evidence_row
    FROM "payment_refund_reconciliation_evidence" e
    JOIN "payment_refund_execution_jobs" j ON j."id" = e."executionJobId"
    WHERE e."id" = NEW."evidenceId"
    FOR SHARE OF e, j;

  IF NOT FOUND THEN RAISE EXCEPTION 'Refund reconciliation evidence not found'; END IF;
  SELECT * INTO review_row
    FROM "payment_refund_reconciliation_reviews"
    WHERE "evidenceId" = NEW."evidenceId"
    FOR SHARE;
  IF NOT FOUND OR review_row."decision" <> 'ACCEPTED' THEN
    RAISE EXCEPTION 'Only independently accepted evidence can be financially matched';
  END IF;

  SELECT * INTO refund_row
    FROM "payment_refund_requests"
    WHERE "id" = evidence_row."refundRequestId"
    FOR SHARE;
  IF NOT FOUND OR evidence_row.job_status <> 'MANUAL_REVIEW' OR refund_row."status" <> 'MANUAL_REVIEW' THEN
    RAISE EXCEPTION 'Refund must remain under manual review';
  END IF;
  IF evidence_row."observation" <> 'REFUNDED' THEN
    RAISE EXCEPTION 'Only REFUNDED observations can be financially matched';
  END IF;
  IF NEW."actorUserId" IN (evidence_row."actorUserId", review_row."actorUserId", refund_row."requestedByUserId")
     OR NEW."actorUserId" = refund_row."decidedByUserId" THEN
    RAISE EXCEPTION 'Financial matcher must be independent from prior participants';
  END IF;

  amount_matches := NEW."observedAmountRials" = refund_row."amountRials"
                    AND NEW."currency" = refund_row."currency";
  IF NEW."decision" = 'MATCHED' AND NOT amount_matches THEN
    RAISE EXCEPTION 'MATCHED requires exact amount and currency equality';
  END IF;
  IF NEW."decision" = 'MISMATCH' AND amount_matches THEN
    RAISE EXCEPTION 'MISMATCH requires an amount or currency difference';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "payment_refund_reconciliation_matches_validate"
BEFORE INSERT ON "payment_refund_reconciliation_matches"
FOR EACH ROW EXECUTE FUNCTION enforce_refund_reconciliation_match();

CREATE OR REPLACE FUNCTION prevent_refund_reconciliation_match_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Refund reconciliation matches are append-only';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "payment_refund_reconciliation_matches_immutable"
BEFORE UPDATE OR DELETE ON "payment_refund_reconciliation_matches"
FOR EACH ROW EXECUTE FUNCTION prevent_refund_reconciliation_match_mutation();
