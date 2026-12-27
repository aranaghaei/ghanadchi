-- Ghanadchi B2B foundation hardening.
-- Existing TIMESTAMP values were written by Prisma as UTC wall-clock values.
-- Interpret those legacy values as UTC during conversion; all future values
-- are stored as absolute instants and are independent of the DB session TZ.
DO $$
DECLARE r record;
BEGIN
  FOR r IN
    SELECT table_schema, table_name, column_name
    FROM information_schema.columns
    WHERE table_schema = current_schema()
      AND data_type = 'timestamp without time zone'
  LOOP
    EXECUTE format(
      'ALTER TABLE %I.%I ALTER COLUMN %I TYPE timestamptz(3) USING (%I AT TIME ZONE ''UTC'')',
      r.table_schema, r.table_name, r.column_name, r.column_name
    );
  END LOOP;
END $$;

-- A line may only be fulfilled from the seller store that owns its offer.
-- Monetary snapshots must use the same currency as the seller order, and
-- line totals use the documented minor-unit rounding rule.
CREATE OR REPLACE FUNCTION enforce_order_item_integrity()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_store_id uuid;
  v_order_currency varchar(3);
BEGIN
  SELECT so."storeId", so."currency"
    INTO v_store_id, v_order_currency
  FROM seller_orders so WHERE so.id = NEW."sellerOrderId";

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Seller order does not exist' USING ERRCODE = '23503';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM seller_offers o
    WHERE o.id = NEW."offerId" AND o."storeId" = v_store_id
  ) THEN
    RAISE EXCEPTION 'Order item offer must belong to its seller order store'
      USING ERRCODE = '23514';
  END IF;

  IF NEW.currency <> v_order_currency THEN
    RAISE EXCEPTION 'Order item currency must match seller order currency'
      USING ERRCODE = '23514';
  END IF;

  IF NEW.quantity <= 0 OR NEW."unitPrice" < 0 OR NEW."discountAmount" < 0 OR NEW."taxAmount" < 0 THEN
    RAISE EXCEPTION 'Order item quantity and monetary values are invalid'
      USING ERRCODE = '23514';
  END IF;

  IF NEW."discountAmount"::numeric > NEW.quantity * NEW."unitPrice"::numeric THEN
    RAISE EXCEPTION 'Order item discount exceeds gross line amount'
      USING ERRCODE = '23514';
  END IF;

  IF NEW."lineTotalAmount"::numeric <>
     round(NEW.quantity * NEW."unitPrice"::numeric) - NEW."discountAmount"::numeric + NEW."taxAmount"::numeric THEN
    RAISE EXCEPTION 'Order item line total does not match quantity, price, discount and tax'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END $$;

CREATE TRIGGER order_items_integrity_trg
BEFORE INSERT OR UPDATE OF "sellerOrderId", "offerId", currency, quantity,
  "unitPrice", "discountAmount", "taxAmount", "lineTotalAmount"
ON order_items FOR EACH ROW EXECUTE FUNCTION enforce_order_item_integrity();

-- Enforce order/seller-order monetary rollups at transaction commit. This is
-- deferred so checkout can insert the parent and all child rows atomically.
CREATE OR REPLACE FUNCTION enforce_order_financial_rollups()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  v_order_id uuid;
  v_seller_order_id uuid;
  v_so record;
  v_order record;
  v_item record;
BEGIN
  IF TG_TABLE_NAME = 'orders' THEN
    IF TG_OP = 'DELETE' THEN v_order_id := OLD.id; ELSE v_order_id := NEW.id; END IF;
  ELSIF TG_TABLE_NAME = 'seller_orders' THEN
    IF TG_OP = 'DELETE' THEN
      v_order_id := OLD."orderId";
      v_seller_order_id := OLD.id;
    ELSE
      v_order_id := NEW."orderId";
      v_seller_order_id := NEW.id;
    END IF;
  ELSIF TG_TABLE_NAME = 'order_items' THEN
    IF TG_OP = 'DELETE' THEN v_seller_order_id := OLD."sellerOrderId";
    ELSE v_seller_order_id := NEW."sellerOrderId"; END IF;
    SELECT so."orderId" INTO v_order_id FROM seller_orders so WHERE so.id = v_seller_order_id;
  END IF;

  IF v_seller_order_id IS NOT NULL THEN
    SELECT so.* INTO v_so FROM seller_orders so WHERE so.id = v_seller_order_id;
    IF FOUND THEN
      SELECT
        COALESCE(sum(round(oi.quantity * oi."unitPrice"::numeric)), 0)::bigint AS subtotal,
        COALESCE(sum(oi."discountAmount"), 0)::bigint AS discount,
        COALESCE(sum(oi."taxAmount"), 0)::bigint AS tax,
        COALESCE(sum(oi."lineTotalAmount"), 0)::bigint AS lines_total,
        count(*) AS item_count,
        count(*) FILTER (WHERE oi.currency <> v_so.currency) AS currency_mismatches
      INTO v_item
      FROM order_items oi WHERE oi."sellerOrderId" = v_seller_order_id;

      IF v_item.currency_mismatches > 0
        OR v_so."subtotalAmount" <> v_item.subtotal
        OR v_so."discountAmount" <> v_item.discount
        OR v_so."taxAmount" <> v_item.tax
        OR v_so."totalAmount" <> v_item.lines_total + v_so."shippingAmount" THEN
        RAISE EXCEPTION 'Seller order financial totals do not reconcile with its items'
          USING ERRCODE = '23514';
      END IF;
    END IF;
  END IF;

  IF v_order_id IS NOT NULL THEN
    SELECT o.* INTO v_order FROM orders o WHERE o.id = v_order_id;
    IF FOUND THEN
      SELECT
        COALESCE(sum(so."subtotalAmount"), 0)::bigint AS subtotal,
        COALESCE(sum(so."discountAmount"), 0)::bigint AS discount,
        COALESCE(sum(so."shippingAmount"), 0)::bigint AS shipping,
        COALESCE(sum(so."taxAmount"), 0)::bigint AS tax,
        COALESCE(sum(so."totalAmount"), 0)::bigint AS total,
        count(*) FILTER (WHERE so.currency <> v_order.currency) AS currency_mismatches
      INTO v_so
      FROM seller_orders so WHERE so."orderId" = v_order_id;

      IF v_so.currency_mismatches > 0
        OR v_order."subtotalAmount" <> v_so.subtotal
        OR v_order."discountAmount" <> v_so.discount
        OR v_order."shippingAmount" <> v_so.shipping
        OR v_order."taxAmount" <> v_so.tax
        OR v_order."totalAmount" <> v_so.total THEN
        RAISE EXCEPTION 'Buyer order financial totals do not reconcile with seller orders'
          USING ERRCODE = '23514';
      END IF;
    END IF;
  END IF;

  RETURN NULL;
END $$;

CREATE CONSTRAINT TRIGGER orders_financial_rollup_ct
AFTER INSERT OR UPDATE ON orders DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION enforce_order_financial_rollups();
CREATE CONSTRAINT TRIGGER seller_orders_financial_rollup_ct
AFTER INSERT OR UPDATE ON seller_orders DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION enforce_order_financial_rollups();
CREATE CONSTRAINT TRIGGER order_items_financial_rollup_ct
AFTER INSERT OR UPDATE OR DELETE ON order_items DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION enforce_order_financial_rollups();

-- Append-only operational ledgers must not be deletable by the application
-- runtime role. Table ownership remains a privileged migration/DBA concern.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'gh_runtime') THEN
    REVOKE DELETE, TRUNCATE ON TABLE order_status_history,
      stock_movements, stock_reservation_allocations FROM gh_runtime;
    REVOKE UPDATE ON TABLE order_status_history, stock_movements,
      stock_reservation_allocations FROM gh_runtime;
  END IF;
END $$;

-- Prevent detached/fabricated order history and require every status change to
-- carry its matching history row in the same transaction.
CREATE OR REPLACE FUNCTION validate_order_status_history_insert()
RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE v_status "OrderStatus";
BEGIN
  SELECT o.status INTO v_status FROM orders o WHERE o.id = NEW."orderId";
  IF NOT FOUND OR v_status <> NEW."toStatus" THEN
    RAISE EXCEPTION 'Order history target status must match the current order status'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER order_status_history_matches_order_trg
BEFORE INSERT ON order_status_history
FOR EACH ROW EXECUTE FUNCTION validate_order_status_history_insert();

CREATE OR REPLACE FUNCTION require_order_status_history()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status IS DISTINCT FROM NEW.status AND NOT EXISTS (
    SELECT 1 FROM order_status_history h
    WHERE h."orderId" = NEW.id
      AND h."fromStatus" IS NOT DISTINCT FROM OLD.status
      AND h."toStatus" = NEW.status
  ) THEN
    RAISE EXCEPTION 'Every order status transition requires a matching history row'
      USING ERRCODE = '23514';
  END IF;
  RETURN NULL;
END $$;

CREATE CONSTRAINT TRIGGER orders_require_status_history_ct
AFTER UPDATE ON orders DEFERRABLE INITIALLY DEFERRED
FOR EACH ROW EXECUTE FUNCTION require_order_status_history();
