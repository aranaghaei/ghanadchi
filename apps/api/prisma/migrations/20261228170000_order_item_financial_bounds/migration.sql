-- Prevent discounts from exceeding the gross value of an order line.
-- quantity is DECIMAL(14,3) and unitPrice/discountAmount are BIGINT, so
-- PostgreSQL evaluates the product as exact NUMERIC arithmetic.
ALTER TABLE "order_items"
  ADD CONSTRAINT "order_items_discount_not_above_gross_chk"
  CHECK ("discountAmount"::numeric <= "quantity" * "unitPrice"::numeric);
