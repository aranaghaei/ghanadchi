-- Reservation expiry is part of the reservation's original commitment.
-- Application services never extend it after INSERT. Allowing a plain UPDATE
-- while ACTIVE lets any SQL writer keep a reservation alive indefinitely.
-- Replace the lifecycle guard so expiresAt is immutable in every state.

CREATE OR REPLACE FUNCTION "ghanadchi_enforce_reservation_state_transition"()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF NEW."idempotencyKey" IS DISTINCT FROM OLD."idempotencyKey"
     OR NEW."quantity" IS DISTINCT FROM OLD."quantity"
     OR NEW."warehouseId" IS DISTINCT FROM OLD."warehouseId"
     OR NEW."offerId" IS DISTINCT FROM OLD."offerId"
     OR NEW."orderItemId" IS DISTINCT FROM OLD."orderItemId"
     OR NEW."referenceType" IS DISTINCT FROM OLD."referenceType"
     OR NEW."referenceId" IS DISTINCT FROM OLD."referenceId"
     OR NEW."createdAt" IS DISTINCT FROM OLD."createdAt" THEN
    RAISE EXCEPTION 'Stock reservation identity and quantity fields are immutable'
      USING ERRCODE = '23514',
            CONSTRAINT = 'stock_reservations_identity_immutable';
  END IF;

  IF NEW."expiresAt" IS DISTINCT FROM OLD."expiresAt" THEN
    RAISE EXCEPTION 'Stock reservation expiration is immutable after creation'
      USING ERRCODE = '23514',
            CONSTRAINT = 'stock_reservations_expiration_immutable';
  END IF;

  IF NEW."status" IS NOT DISTINCT FROM OLD."status"
     AND (
       NEW."confirmedAt" IS DISTINCT FROM OLD."confirmedAt"
       OR NEW."releasedAt" IS DISTINCT FROM OLD."releasedAt"
     ) THEN
    RAISE EXCEPTION 'Reservation lifecycle timestamps may change only with a state transition'
      USING ERRCODE = '23514',
            CONSTRAINT = 'stock_reservations_lifecycle_timestamps_immutable';
  END IF;

  IF NEW."status" IS DISTINCT FROM OLD."status" THEN
    IF OLD."status" <> 'ACTIVE'
       OR NEW."status" NOT IN ('CONFIRMED', 'RELEASED', 'EXPIRED', 'CANCELLED') THEN
      RAISE EXCEPTION 'Invalid stock reservation state transition'
        USING ERRCODE = '23514',
              CONSTRAINT = 'stock_reservations_valid_state_transition';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;
