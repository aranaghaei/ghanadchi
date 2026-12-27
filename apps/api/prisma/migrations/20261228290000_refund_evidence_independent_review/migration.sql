CREATE TYPE "RefundEvidenceReviewDecision" AS ENUM (
  'ACCEPTED', 'REJECTED', 'NEEDS_MORE_INFO'
);

CREATE TABLE "payment_refund_reconciliation_reviews" (
  "id" UUID NOT NULL,
  "evidenceId" UUID NOT NULL,
  "actorUserId" UUID NOT NULL,
  "decision" "RefundEvidenceReviewDecision" NOT NULL,
  "reason" VARCHAR(1000) NOT NULL,
  "idempotencyKey" VARCHAR(120) NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "payment_refund_reconciliation_reviews_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "payment_refund_reconciliation_reviews_evidence_fkey"
    FOREIGN KEY ("evidenceId") REFERENCES "payment_refund_reconciliation_evidence"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "payment_refund_reconciliation_reviews_reason_nonempty"
    CHECK (length(trim("reason")) >= 10)
);

CREATE UNIQUE INDEX "payment_refund_reconciliation_reviews_evidenceId_key"
  ON "payment_refund_reconciliation_reviews"("evidenceId");
CREATE UNIQUE INDEX "payment_refund_reconciliation_reviews_idempotencyKey_key"
  ON "payment_refund_reconciliation_reviews"("idempotencyKey");
CREATE INDEX "payment_refund_reconciliation_reviews_actor_created_idx"
  ON "payment_refund_reconciliation_reviews"("actorUserId", "createdAt");

-- Enforce the independent-review boundary in PostgreSQL as well as the service layer.
CREATE OR REPLACE FUNCTION enforce_independent_refund_evidence_review() RETURNS trigger AS $$
DECLARE
  evidence_actor UUID;
  evidence_source "RefundEvidenceSource";
  evidence_observation "RefundProviderObservation";
  refund_requester UUID;
  refund_decider UUID;
  job_status "PaymentRefundExecutionJobStatus";
  refund_status "PaymentRefundStatus";
BEGIN
  SELECT evidence."actorUserId", evidence."source", evidence."observation",
         refund."requestedByUserId", refund."decidedByUserId",
         job."status", refund."status"
    INTO evidence_actor, evidence_source, evidence_observation,
         refund_requester, refund_decider, job_status, refund_status
  FROM "payment_refund_reconciliation_evidence" AS evidence
  JOIN "payment_refund_execution_jobs" AS job ON job."id" = evidence."executionJobId"
  JOIN "payment_refund_requests" AS refund ON refund."id" = job."refundRequestId"
  WHERE evidence."id" = NEW."evidenceId"
  FOR SHARE OF job, refund;

  IF evidence_actor IS NULL THEN
    RAISE EXCEPTION 'refund reconciliation evidence not found';
  END IF;
  IF job_status <> 'MANUAL_REVIEW' OR refund_status <> 'MANUAL_REVIEW' THEN
    RAISE EXCEPTION 'refund must remain in manual review';
  END IF;
  IF NEW."actorUserId" = evidence_actor
     OR NEW."actorUserId" = refund_requester
     OR NEW."actorUserId" = refund_decider THEN
    RAISE EXCEPTION 'reviewer must be independent from evidence submitter, requester, and original decision-maker';
  END IF;
  IF NEW."decision" = 'ACCEPTED'
     AND (evidence_observation = 'UNKNOWN' OR evidence_source = 'OTHER') THEN
    RAISE EXCEPTION 'inconclusive or unclassified evidence cannot be accepted';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER payment_refund_reconciliation_reviews_independence
BEFORE INSERT ON "payment_refund_reconciliation_reviews"
FOR EACH ROW EXECUTE FUNCTION enforce_independent_refund_evidence_review();

-- Reviews are immutable audit records.
CREATE OR REPLACE FUNCTION prevent_refund_evidence_review_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'payment refund reconciliation reviews are append-only';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER payment_refund_reconciliation_reviews_no_update
BEFORE UPDATE OR DELETE ON "payment_refund_reconciliation_reviews"
FOR EACH ROW EXECUTE FUNCTION prevent_refund_evidence_review_mutation();
