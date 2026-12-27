-- Payment persistence foundation: intent -> attempts -> redirect sessions + durable callback inbox.
-- This migration intentionally does not alter order status or inventory. A verified
-- payment must be reconciled in a separate transaction before business state changes.

CREATE TYPE "PaymentIntentStatus" AS ENUM (
  'PENDING', 'PROCESSING', 'SUCCEEDED', 'FAILED', 'CANCELLED', 'EXPIRED',
  'REQUIRES_RECONCILIATION'
);
CREATE TYPE "PaymentAttemptStatus" AS ENUM (
  'INITIATING', 'PENDING', 'VERIFYING', 'SUCCEEDED', 'FAILED', 'CANCELLED',
  'EXPIRED', 'UNKNOWN'
);
CREATE TYPE "PaymentProvider" AS ENUM ('ZARINPAL');
CREATE TYPE "PaymentWebhookStatus" AS ENUM (
  'RECEIVED', 'PROCESSING', 'PROCESSED', 'FAILED', 'IGNORED'
);

CREATE TABLE "payment_intents" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "orderId" UUID NOT NULL,
  "amountRials" BIGINT NOT NULL,
  "currency" VARCHAR(3) NOT NULL DEFAULT 'IRR',
  "status" "PaymentIntentStatus" NOT NULL DEFAULT 'PENDING',
  "idempotencyKey" VARCHAR(120) NOT NULL,
  "expiresAt" TIMESTAMPTZ(3),
  "succeededAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "payment_intents_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "payment_intents_orderId_fkey"
    FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "payment_intents_amount_positive" CHECK ("amountRials" > 0),
  CONSTRAINT "payment_intents_currency_irr" CHECK ("currency" = 'IRR')
);
CREATE UNIQUE INDEX "payment_intents_orderId_key" ON "payment_intents"("orderId");
CREATE UNIQUE INDEX "payment_intents_idempotencyKey_key" ON "payment_intents"("idempotencyKey");
CREATE INDEX "payment_intents_status_expiresAt_idx" ON "payment_intents"("status", "expiresAt");

CREATE TABLE "payment_attempts" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "paymentIntentId" UUID NOT NULL,
  "provider" "PaymentProvider" NOT NULL,
  "status" "PaymentAttemptStatus" NOT NULL DEFAULT 'INITIATING',
  "amountRials" BIGINT NOT NULL,
  "currency" VARCHAR(3) NOT NULL DEFAULT 'IRR',
  "authority" VARCHAR(80),
  "providerReferenceId" VARCHAR(80),
  "failureCode" VARCHAR(100),
  "requestedAt" TIMESTAMPTZ(3),
  "verifiedAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "payment_attempts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "payment_attempts_intent_fkey"
    FOREIGN KEY ("paymentIntentId") REFERENCES "payment_intents"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "payment_attempts_amount_positive" CHECK ("amountRials" > 0),
  CONSTRAINT "payment_attempts_currency_irr" CHECK ("currency" = 'IRR')
);
CREATE UNIQUE INDEX "payment_attempts_provider_authority_key"
  ON "payment_attempts"("provider", "authority");
CREATE UNIQUE INDEX "payment_attempts_provider_reference_key"
  ON "payment_attempts"("provider", "providerReferenceId");
CREATE INDEX "payment_attempts_intent_created_idx" ON "payment_attempts"("paymentIntentId", "createdAt");
CREATE INDEX "payment_attempts_provider_status_created_idx" ON "payment_attempts"("provider", "status", "createdAt");

CREATE TABLE "payment_sessions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "attemptId" UUID NOT NULL,
  "redirectUrl" VARCHAR(2000) NOT NULL,
  "expiresAt" TIMESTAMPTZ(3) NOT NULL,
  "consumedAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "payment_sessions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "payment_sessions_attempt_fkey"
    FOREIGN KEY ("attemptId") REFERENCES "payment_attempts"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "payment_sessions_attemptId_key" ON "payment_sessions"("attemptId");
CREATE INDEX "payment_sessions_expiresAt_idx" ON "payment_sessions"("expiresAt");

CREATE TABLE "payment_webhook_inbox" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "provider" "PaymentProvider" NOT NULL,
  "eventKey" VARCHAR(160) NOT NULL,
  "authority" VARCHAR(80),
  "payload" JSONB NOT NULL,
  "status" "PaymentWebhookStatus" NOT NULL DEFAULT 'RECEIVED',
  "processingTries" INTEGER NOT NULL DEFAULT 0,
  "receivedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "processedAt" TIMESTAMPTZ(3),
  "lastError" VARCHAR(500),
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "payment_webhook_inbox_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "payment_webhook_inbox_processing_tries_nonnegative" CHECK ("processingTries" >= 0)
);
CREATE UNIQUE INDEX "payment_webhook_inbox_provider_event_key"
  ON "payment_webhook_inbox"("provider", "eventKey");
CREATE INDEX "payment_webhook_inbox_status_received_idx"
  ON "payment_webhook_inbox"("status", "receivedAt");
CREATE INDEX "payment_webhook_inbox_provider_authority_idx"
  ON "payment_webhook_inbox"("provider", "authority");

-- Validate payment snapshots against the order and intent at insertion time.
CREATE OR REPLACE FUNCTION ghanadchi_validate_payment_intent_order_amount()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE
  v_total bigint;
  v_currency varchar(3);
BEGIN
  SELECT "totalAmount", "currency" INTO v_total, v_currency
  FROM public.orders WHERE "id" = NEW."orderId" FOR SHARE;
  IF NOT FOUND OR v_total IS DISTINCT FROM NEW."amountRials"
     OR v_currency IS DISTINCT FROM NEW."currency" THEN
    RAISE EXCEPTION 'Payment intent amount/currency must match the order snapshot'
      USING ERRCODE = '23514', CONSTRAINT = 'payment_intents_order_amount_match';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER payment_intents_order_amount_guard_trg
BEFORE INSERT ON "payment_intents"
FOR EACH ROW EXECUTE FUNCTION ghanadchi_validate_payment_intent_order_amount();

CREATE OR REPLACE FUNCTION ghanadchi_guard_order_financial_snapshot_after_intent()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF (NEW."totalAmount" IS DISTINCT FROM OLD."totalAmount"
      OR NEW."currency" IS DISTINCT FROM OLD."currency")
     AND EXISTS (
       SELECT 1 FROM public.payment_intents pi WHERE pi."orderId" = OLD."id"
     ) THEN
    RAISE EXCEPTION 'Order amount/currency cannot change after payment intent creation'
      USING ERRCODE = '23514', CONSTRAINT = 'orders_payment_financial_snapshot_immutable';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER orders_payment_financial_snapshot_guard_trg
BEFORE UPDATE OF "totalAmount", "currency" ON "orders"
FOR EACH ROW EXECUTE FUNCTION ghanadchi_guard_order_financial_snapshot_after_intent();

CREATE OR REPLACE FUNCTION ghanadchi_validate_payment_attempt_amount()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE
  v_amount bigint;
  v_currency varchar(3);
BEGIN
  SELECT "amountRials", "currency" INTO v_amount, v_currency
  FROM public.payment_intents WHERE "id" = NEW."paymentIntentId" FOR SHARE;
  IF NOT FOUND OR v_amount IS DISTINCT FROM NEW."amountRials"
     OR v_currency IS DISTINCT FROM NEW."currency" THEN
    RAISE EXCEPTION 'Payment attempt amount/currency must match its intent'
      USING ERRCODE = '23514', CONSTRAINT = 'payment_attempts_intent_amount_match';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER payment_attempts_intent_amount_guard_trg
BEFORE INSERT ON "payment_attempts"
FOR EACH ROW EXECUTE FUNCTION ghanadchi_validate_payment_attempt_amount();

-- Snapshot columns cannot be silently rewritten after a checkout attempt exists.
CREATE OR REPLACE FUNCTION ghanadchi_guard_payment_intent_snapshot()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF NEW."orderId" IS DISTINCT FROM OLD."orderId"
     OR NEW."amountRials" IS DISTINCT FROM OLD."amountRials"
     OR NEW."currency" IS DISTINCT FROM OLD."currency"
     OR NEW."idempotencyKey" IS DISTINCT FROM OLD."idempotencyKey" THEN
    RAISE EXCEPTION 'Payment intent financial snapshot is immutable'
      USING ERRCODE = '23514', CONSTRAINT = 'payment_intents_snapshot_immutable';
  END IF;
  IF OLD."succeededAt" IS NOT NULL AND NEW."succeededAt" IS DISTINCT FROM OLD."succeededAt" THEN
    RAISE EXCEPTION 'Payment intent succeededAt is immutable'
      USING ERRCODE = '23514', CONSTRAINT = 'payment_intents_succeeded_at_immutable';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER payment_intents_snapshot_guard_trg
BEFORE UPDATE ON "payment_intents"
FOR EACH ROW EXECUTE FUNCTION ghanadchi_guard_payment_intent_snapshot();

CREATE OR REPLACE FUNCTION ghanadchi_guard_payment_attempt_snapshot()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF NEW."paymentIntentId" IS DISTINCT FROM OLD."paymentIntentId"
     OR NEW."provider" IS DISTINCT FROM OLD."provider"
     OR NEW."amountRials" IS DISTINCT FROM OLD."amountRials"
     OR NEW."currency" IS DISTINCT FROM OLD."currency" THEN
    RAISE EXCEPTION 'Payment attempt financial snapshot is immutable'
      USING ERRCODE = '23514', CONSTRAINT = 'payment_attempts_snapshot_immutable';
  END IF;
  IF OLD."authority" IS NOT NULL AND NEW."authority" IS DISTINCT FROM OLD."authority"
     OR OLD."providerReferenceId" IS NOT NULL
        AND NEW."providerReferenceId" IS DISTINCT FROM OLD."providerReferenceId" THEN
    RAISE EXCEPTION 'Provider identifiers are immutable once assigned'
      USING ERRCODE = '23514', CONSTRAINT = 'payment_attempts_provider_ids_immutable';
  END IF;
  IF OLD."verifiedAt" IS NOT NULL AND NEW."verifiedAt" IS DISTINCT FROM OLD."verifiedAt" THEN
    RAISE EXCEPTION 'Payment attempt verifiedAt is immutable'
      USING ERRCODE = '23514', CONSTRAINT = 'payment_attempts_verified_at_immutable';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER payment_attempts_snapshot_guard_trg
BEFORE UPDATE ON "payment_attempts"
FOR EACH ROW EXECUTE FUNCTION ghanadchi_guard_payment_attempt_snapshot();

CREATE OR REPLACE FUNCTION ghanadchi_guard_payment_session_snapshot()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF NEW."attemptId" IS DISTINCT FROM OLD."attemptId"
     OR NEW."redirectUrl" IS DISTINCT FROM OLD."redirectUrl"
     OR NEW."expiresAt" IS DISTINCT FROM OLD."expiresAt" THEN
    RAISE EXCEPTION 'Payment session redirect snapshot is immutable'
      USING ERRCODE = '23514', CONSTRAINT = 'payment_sessions_snapshot_immutable';
  END IF;
  IF OLD."consumedAt" IS NOT NULL AND NEW."consumedAt" IS DISTINCT FROM OLD."consumedAt" THEN
    RAISE EXCEPTION 'Payment session consumedAt is immutable'
      USING ERRCODE = '23514', CONSTRAINT = 'payment_sessions_consumed_at_immutable';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER payment_sessions_snapshot_guard_trg
BEFORE UPDATE ON "payment_sessions"
FOR EACH ROW EXECUTE FUNCTION ghanadchi_guard_payment_session_snapshot();

CREATE OR REPLACE FUNCTION ghanadchi_guard_payment_webhook_payload()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF NEW."provider" IS DISTINCT FROM OLD."provider"
     OR NEW."eventKey" IS DISTINCT FROM OLD."eventKey"
     OR NEW."authority" IS DISTINCT FROM OLD."authority"
     OR NEW."payload" IS DISTINCT FROM OLD."payload"
     OR NEW."receivedAt" IS DISTINCT FROM OLD."receivedAt" THEN
    RAISE EXCEPTION 'Payment webhook source payload is immutable'
      USING ERRCODE = '23514', CONSTRAINT = 'payment_webhook_inbox_payload_immutable';
  END IF;
  IF NEW."processingTries" < OLD."processingTries" THEN
    RAISE EXCEPTION 'Webhook processingTries cannot decrease'
      USING ERRCODE = '23514', CONSTRAINT = 'payment_webhook_inbox_tries_monotonic';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER payment_webhook_payload_guard_trg
BEFORE UPDATE ON "payment_webhook_inbox"
FOR EACH ROW EXECUTE FUNCTION ghanadchi_guard_payment_webhook_payload();

COMMENT ON TABLE "payment_intents" IS
  'One immutable IRR amount snapshot per buyer order; provider retries are separate attempts.';
COMMENT ON TABLE "payment_attempts" IS
  'Provider-specific payment attempts. A provider callback is never proof of payment; server verification is required.';
COMMENT ON TABLE "payment_sessions" IS
  'Persisted browser redirect session; redirect completion is not authoritative payment confirmation.';
COMMENT ON TABLE "payment_webhook_inbox" IS
  'Idempotent durable inbox retaining provider callback payloads for processing and reconciliation.';
