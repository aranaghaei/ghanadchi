-- Persist an append-only audit trail for seller-side fulfillment transitions.
-- History is written by database triggers so status changes cannot omit it.

CREATE TABLE "seller_order_status_history" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "sellerOrderId" UUID NOT NULL,
  "fromStatus" "SellerOrderStatus",
  "toStatus" "SellerOrderStatus" NOT NULL,
  "reason" VARCHAR(500),
  "changedBy" UUID,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT clock_timestamp(),
  CONSTRAINT "seller_order_status_history_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "seller_order_status_history_sellerOrderId_fkey"
    FOREIGN KEY ("sellerOrderId") REFERENCES "seller_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "seller_order_status_history_order_created_idx"
  ON "seller_order_status_history"("sellerOrderId", "createdAt");
CREATE INDEX "seller_order_status_history_target_created_idx"
  ON "seller_order_status_history"("toStatus", "createdAt");

-- The trigger function owns the only normal write path to this table. A fixed
-- search_path prevents object-shadowing when executing with elevated rights.
CREATE OR REPLACE FUNCTION ghanadchi_record_seller_order_status_history()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_actor_text text;
  v_actor uuid;
BEGIN
  v_actor_text := nullif(current_setting('app.user_id', true), '');
  IF v_actor_text ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    v_actor := v_actor_text::uuid;
  END IF;

  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.seller_order_status_history
      ("sellerOrderId", "fromStatus", "toStatus", "changedBy")
    VALUES (NEW.id, NULL, NEW.status, v_actor);
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.seller_order_status_history
      ("sellerOrderId", "fromStatus", "toStatus", "changedBy")
    VALUES (NEW.id, OLD.status, NEW.status, v_actor);
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER seller_orders_record_initial_status_trg
AFTER INSERT ON seller_orders
FOR EACH ROW EXECUTE FUNCTION ghanadchi_record_seller_order_status_history();

CREATE TRIGGER seller_orders_record_status_transition_trg
AFTER UPDATE OF status ON seller_orders
FOR EACH ROW
WHEN (OLD.status IS DISTINCT FROM NEW.status)
EXECUTE FUNCTION ghanadchi_record_seller_order_status_history();

CREATE OR REPLACE FUNCTION ghanadchi_reject_seller_order_history_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  RAISE EXCEPTION 'Seller order status history is append-only'
    USING ERRCODE = '55000', CONSTRAINT = 'seller_order_status_history_append_only';
END;
$$;

CREATE TRIGGER seller_order_status_history_no_update_delete_trg
BEFORE UPDATE OR DELETE ON seller_order_status_history
FOR EACH ROW EXECUTE FUNCTION ghanadchi_reject_seller_order_history_mutation();

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gh_runtime') THEN
    REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE seller_order_status_history FROM gh_runtime;
    GRANT SELECT ON TABLE seller_order_status_history TO gh_runtime;
  END IF;
END;
$$;

COMMENT ON TABLE seller_order_status_history IS
  'Append-only database-generated audit history for seller order status transitions.';
