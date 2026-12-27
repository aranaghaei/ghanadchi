CREATE TYPE "PaymentRefundStatus" AS ENUM ('REQUESTED', 'APPROVED', 'REJECTED', 'PROCESSING', 'SUCCEEDED', 'FAILED', 'MANUAL_REVIEW');

CREATE TABLE "payment_refund_requests" (
  "id" UUID NOT NULL,
  "attemptId" UUID NOT NULL,
  "amountRials" BIGINT NOT NULL,
  "currency" VARCHAR(3) NOT NULL DEFAULT 'IRR',
  "status" "PaymentRefundStatus" NOT NULL DEFAULT 'REQUESTED',
  "idempotencyKey" VARCHAR(120) NOT NULL,
  "reason" VARCHAR(1000) NOT NULL,
  "requestedByUserId" UUID NOT NULL,
  "decidedByUserId" UUID,
  "decisionReason" VARCHAR(1000),
  "providerRefundReference" VARCHAR(100),
  "requestedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "decidedAt" TIMESTAMPTZ(3),
  "completedAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "payment_refund_requests_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "payment_refund_requests_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "payment_attempts"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "payment_refund_requests_positive_amount" CHECK ("amountRials" > 0),
  CONSTRAINT "payment_refund_requests_reason_nonempty" CHECK (length(trim("reason")) >= 10)
);
CREATE UNIQUE INDEX "payment_refund_requests_idempotencyKey_key" ON "payment_refund_requests"("idempotencyKey");
CREATE INDEX "payment_refund_requests_attemptId_status_requestedAt_idx" ON "payment_refund_requests"("attemptId", "status", "requestedAt");
CREATE INDEX "payment_refund_requests_status_requestedAt_idx" ON "payment_refund_requests"("status", "requestedAt");

-- Serialize reservations of refundable amount for each payment attempt.
CREATE OR REPLACE FUNCTION enforce_refund_request_ceiling() RETURNS trigger AS $$
DECLARE captured BIGINT; reserved BIGINT;
BEGIN
  IF NEW."status" NOT IN ('REQUESTED','APPROVED','PROCESSING','SUCCEEDED','MANUAL_REVIEW') THEN RETURN NEW; END IF;
  SELECT "amountRials" INTO captured FROM "payment_attempts" WHERE "id" = NEW."attemptId" AND "status" = 'SUCCEEDED' FOR UPDATE;
  IF captured IS NULL THEN RAISE EXCEPTION 'refund requires a succeeded payment attempt'; END IF;
  SELECT COALESCE(SUM("amountRials"), 0) INTO reserved FROM "payment_refund_requests"
    WHERE "attemptId" = NEW."attemptId" AND "status" IN ('REQUESTED','APPROVED','PROCESSING','SUCCEEDED','MANUAL_REVIEW')
      AND (TG_OP = 'INSERT' OR "id" <> NEW."id");
  IF reserved + NEW."amountRials" > captured THEN RAISE EXCEPTION 'refund amount exceeds refundable balance'; END IF;
  RETURN NEW;
END; $$ LANGUAGE plpgsql;
CREATE TRIGGER payment_refund_requests_ceiling BEFORE INSERT OR UPDATE OF "attemptId", "amountRials", "status" ON "payment_refund_requests"
FOR EACH ROW EXECUTE FUNCTION enforce_refund_request_ceiling();
CREATE UNIQUE INDEX "payment_refund_requests_providerRefundReference_key"
  ON "payment_refund_requests"("providerRefundReference")
  WHERE "providerRefundReference" IS NOT NULL;
