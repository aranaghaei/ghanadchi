-- Each checkout attempt has its own caller idempotency key. This prevents
-- duplicate provider request creation on client/network retries.
ALTER TABLE "payment_attempts"
  ADD COLUMN "idempotencyKey" VARCHAR(120);

-- Existing rows (if any) receive stable, non-client-generated keys before NOT NULL.
UPDATE "payment_attempts"
SET "idempotencyKey" = 'legacy-' || "id"::text
WHERE "idempotencyKey" IS NULL;

ALTER TABLE "payment_attempts"
  ALTER COLUMN "idempotencyKey" SET NOT NULL;
CREATE UNIQUE INDEX "payment_attempts_idempotencyKey_key"
  ON "payment_attempts"("idempotencyKey");

-- At most one unresolved provider attempt may exist for a single intent.
CREATE UNIQUE INDEX "payment_attempts_one_live_per_intent_key"
  ON "payment_attempts"("paymentIntentId")
  WHERE "status" IN ('INITIATING', 'PENDING', 'VERIFYING', 'UNKNOWN');

-- Database-level payment lifecycle constraints protect against bypassing services.
CREATE OR REPLACE FUNCTION ghanadchi_guard_payment_intent_status()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF NEW."status" IS DISTINCT FROM OLD."status" AND NOT (
    (OLD."status" = 'PENDING' AND NEW."status" IN ('PROCESSING', 'CANCELLED', 'EXPIRED', 'FAILED')) OR
    (OLD."status" = 'PROCESSING' AND NEW."status" IN ('PENDING', 'SUCCEEDED', 'FAILED', 'CANCELLED', 'EXPIRED', 'REQUIRES_RECONCILIATION')) OR
    (OLD."status" = 'REQUIRES_RECONCILIATION' AND NEW."status" = 'PROCESSING')
  ) THEN
    RAISE EXCEPTION 'Invalid payment intent transition: % -> %', OLD."status", NEW."status"
      USING ERRCODE = '23514', CONSTRAINT = 'payment_intents_valid_status_transition';
  END IF;
  IF OLD."succeededAt" IS NOT NULL AND NEW."succeededAt" IS DISTINCT FROM OLD."succeededAt" THEN
    RAISE EXCEPTION 'Payment intent succeededAt is immutable'
      USING ERRCODE = '23514', CONSTRAINT = 'payment_intents_succeeded_at_immutable';
  END IF;
  IF NEW."status" = 'SUCCEEDED' AND NEW."succeededAt" IS NULL THEN
    RAISE EXCEPTION 'Succeeded payment intent requires succeededAt'
      USING ERRCODE = '23514', CONSTRAINT = 'payment_intents_succeeded_at_required';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER payment_intents_status_guard_trg
BEFORE UPDATE OF "status", "succeededAt" ON "payment_intents"
FOR EACH ROW EXECUTE FUNCTION ghanadchi_guard_payment_intent_status();

CREATE OR REPLACE FUNCTION ghanadchi_guard_payment_attempt_status()
RETURNS trigger LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF NEW."status" IS DISTINCT FROM OLD."status" AND NOT (
    (OLD."status" = 'INITIATING' AND NEW."status" IN ('PENDING', 'FAILED', 'UNKNOWN', 'CANCELLED')) OR
    (OLD."status" = 'PENDING' AND NEW."status" IN ('VERIFYING', 'FAILED', 'UNKNOWN', 'CANCELLED', 'EXPIRED')) OR
    (OLD."status" = 'VERIFYING' AND NEW."status" IN ('SUCCEEDED', 'FAILED', 'UNKNOWN', 'CANCELLED')) OR
    (OLD."status" = 'UNKNOWN' AND NEW."status" IN ('VERIFYING', 'SUCCEEDED', 'FAILED', 'CANCELLED'))
  ) THEN
    RAISE EXCEPTION 'Invalid payment attempt transition: % -> %', OLD."status", NEW."status"
      USING ERRCODE = '23514', CONSTRAINT = 'payment_attempts_valid_status_transition';
  END IF;
  IF NEW."status" = 'SUCCEEDED' AND (NEW."verifiedAt" IS NULL OR NEW."providerReferenceId" IS NULL) THEN
    RAISE EXCEPTION 'Succeeded payment attempt requires provider reference and verifiedAt'
      USING ERRCODE = '23514', CONSTRAINT = 'payment_attempts_success_evidence_required';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER payment_attempts_status_guard_trg
BEFORE UPDATE OF "status", "verifiedAt", "providerReferenceId" ON "payment_attempts"
FOR EACH ROW EXECUTE FUNCTION ghanadchi_guard_payment_attempt_status();
