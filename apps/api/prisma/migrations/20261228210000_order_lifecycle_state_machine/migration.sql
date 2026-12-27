-- Enforce monotonic order lifecycles at the database boundary.
-- Timestamps are written by the database when the corresponding transition occurs;
-- callers cannot backdate or clear lifecycle milestones through ordinary UPDATEs.

CREATE OR REPLACE FUNCTION ghanadchi_guard_order_lifecycle()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_now timestamptz(3) := clock_timestamp();
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NOT (
      (OLD.status = 'PENDING_CONFIRMATION' AND NEW.status IN ('CONFIRMED', 'CANCELLED', 'REJECTED')) OR
      (OLD.status = 'CONFIRMED' AND NEW.status IN ('PROCESSING', 'PARTIALLY_SHIPPED', 'SHIPPED', 'CANCELLED')) OR
      (OLD.status = 'PROCESSING' AND NEW.status IN ('PARTIALLY_SHIPPED', 'SHIPPED', 'PARTIALLY_COMPLETED', 'COMPLETED', 'CANCELLED')) OR
      (OLD.status = 'PARTIALLY_SHIPPED' AND NEW.status IN ('SHIPPED', 'PARTIALLY_COMPLETED', 'COMPLETED')) OR
      (OLD.status = 'SHIPPED' AND NEW.status IN ('PARTIALLY_COMPLETED', 'COMPLETED')) OR
      (OLD.status = 'PARTIALLY_COMPLETED' AND NEW.status = 'COMPLETED')
    ) THEN
      RAISE EXCEPTION 'Invalid order status transition: % -> %', OLD.status, NEW.status
        USING ERRCODE = '23514', CONSTRAINT = 'orders_valid_status_transition';
    END IF;

    IF NEW.status = 'CONFIRMED' THEN NEW."confirmedAt" := v_now; END IF;
    IF NEW.status = 'CANCELLED' THEN NEW."cancelledAt" := v_now; END IF;
    IF NEW.status = 'COMPLETED' THEN NEW."completedAt" := v_now; END IF;
  END IF;

  IF NEW."confirmedAt" IS DISTINCT FROM OLD."confirmedAt"
     AND NOT (OLD.status IS DISTINCT FROM NEW.status AND NEW.status = 'CONFIRMED') THEN
    RAISE EXCEPTION 'Order confirmedAt can only be set by confirmation transition'
      USING ERRCODE = '23514', CONSTRAINT = 'orders_confirmed_at_transition_only';
  END IF;
  IF NEW."cancelledAt" IS DISTINCT FROM OLD."cancelledAt"
     AND NOT (OLD.status IS DISTINCT FROM NEW.status AND NEW.status = 'CANCELLED') THEN
    RAISE EXCEPTION 'Order cancelledAt can only be set by cancellation transition'
      USING ERRCODE = '23514', CONSTRAINT = 'orders_cancelled_at_transition_only';
  END IF;
  IF NEW."completedAt" IS DISTINCT FROM OLD."completedAt"
     AND NOT (OLD.status IS DISTINCT FROM NEW.status AND NEW.status = 'COMPLETED') THEN
    RAISE EXCEPTION 'Order completedAt can only be set by completion transition'
      USING ERRCODE = '23514', CONSTRAINT = 'orders_completed_at_transition_only';
  END IF;

  IF OLD."confirmedAt" IS NOT NULL AND NEW."confirmedAt" IS DISTINCT FROM OLD."confirmedAt"
     OR OLD."cancelledAt" IS NOT NULL AND NEW."cancelledAt" IS DISTINCT FROM OLD."cancelledAt"
     OR OLD."completedAt" IS NOT NULL AND NEW."completedAt" IS DISTINCT FROM OLD."completedAt" THEN
    RAISE EXCEPTION 'Order lifecycle timestamps are immutable once set'
      USING ERRCODE = '23514', CONSTRAINT = 'orders_lifecycle_timestamps_immutable';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER orders_lifecycle_guard_trg
BEFORE UPDATE OF status, "confirmedAt", "cancelledAt", "completedAt"
ON orders FOR EACH ROW EXECUTE FUNCTION ghanadchi_guard_order_lifecycle();

CREATE OR REPLACE FUNCTION ghanadchi_guard_seller_order_lifecycle()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_now timestamptz(3) := clock_timestamp();
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    IF NOT (
      (OLD.status = 'PENDING_CONFIRMATION' AND NEW.status IN ('CONFIRMED', 'CANCELLED', 'REJECTED')) OR
      (OLD.status = 'CONFIRMED' AND NEW.status IN ('PROCESSING', 'READY_TO_SHIP', 'CANCELLED')) OR
      (OLD.status = 'PROCESSING' AND NEW.status IN ('READY_TO_SHIP', 'CANCELLED')) OR
      (OLD.status = 'READY_TO_SHIP' AND NEW.status = 'SHIPPED') OR
      (OLD.status = 'SHIPPED' AND NEW.status = 'DELIVERED') OR
      (OLD.status = 'DELIVERED' AND NEW.status = 'COMPLETED')
    ) THEN
      RAISE EXCEPTION 'Invalid seller order status transition: % -> %', OLD.status, NEW.status
        USING ERRCODE = '23514', CONSTRAINT = 'seller_orders_valid_status_transition';
    END IF;

    IF NEW.status = 'CONFIRMED' THEN NEW."confirmedAt" := v_now; END IF;
    IF NEW.status = 'SHIPPED' THEN NEW."shippedAt" := v_now; END IF;
    IF NEW.status = 'DELIVERED' THEN NEW."deliveredAt" := v_now; END IF;
    IF NEW.status = 'COMPLETED' THEN NEW."completedAt" := v_now; END IF;
    IF NEW.status = 'CANCELLED' THEN NEW."cancelledAt" := v_now; END IF;
  END IF;

  IF OLD."confirmedAt" IS NOT NULL AND NEW."confirmedAt" IS DISTINCT FROM OLD."confirmedAt"
     OR OLD."shippedAt" IS NOT NULL AND NEW."shippedAt" IS DISTINCT FROM OLD."shippedAt"
     OR OLD."deliveredAt" IS NOT NULL AND NEW."deliveredAt" IS DISTINCT FROM OLD."deliveredAt"
     OR OLD."completedAt" IS NOT NULL AND NEW."completedAt" IS DISTINCT FROM OLD."completedAt"
     OR OLD."cancelledAt" IS NOT NULL AND NEW."cancelledAt" IS DISTINCT FROM OLD."cancelledAt" THEN
    RAISE EXCEPTION 'Seller order lifecycle timestamps are immutable once set'
      USING ERRCODE = '23514', CONSTRAINT = 'seller_orders_lifecycle_timestamps_immutable';
  END IF;

  IF NEW."confirmedAt" IS DISTINCT FROM OLD."confirmedAt"
     AND NOT (OLD.status IS DISTINCT FROM NEW.status AND NEW.status = 'CONFIRMED')
     OR NEW."shippedAt" IS DISTINCT FROM OLD."shippedAt"
     AND NOT (OLD.status IS DISTINCT FROM NEW.status AND NEW.status = 'SHIPPED')
     OR NEW."deliveredAt" IS DISTINCT FROM OLD."deliveredAt"
     AND NOT (OLD.status IS DISTINCT FROM NEW.status AND NEW.status = 'DELIVERED')
     OR NEW."completedAt" IS DISTINCT FROM OLD."completedAt"
     AND NOT (OLD.status IS DISTINCT FROM NEW.status AND NEW.status = 'COMPLETED')
     OR NEW."cancelledAt" IS DISTINCT FROM OLD."cancelledAt"
     AND NOT (OLD.status IS DISTINCT FROM NEW.status AND NEW.status = 'CANCELLED') THEN
    RAISE EXCEPTION 'Seller order lifecycle timestamps can only be set by matching status transition'
      USING ERRCODE = '23514', CONSTRAINT = 'seller_orders_lifecycle_timestamp_transition_only';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER seller_orders_lifecycle_guard_trg
BEFORE UPDATE OF status, "confirmedAt", "shippedAt", "deliveredAt", "completedAt", "cancelledAt"
ON seller_orders FOR EACH ROW EXECUTE FUNCTION ghanadchi_guard_seller_order_lifecycle();
