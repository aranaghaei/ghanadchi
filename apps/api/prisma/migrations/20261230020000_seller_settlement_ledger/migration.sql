CREATE TABLE "seller_settlements" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "sellerOrderId" UUID NOT NULL,
  "orderId" UUID NOT NULL,
  "storeId" UUID NOT NULL,
  "currency" VARCHAR(3) NOT NULL DEFAULT 'IRR',
  "grossAmountRials" BIGINT NOT NULL,
  "commissionBps" INTEGER NOT NULL,
  "commissionRials" BIGINT NOT NULL,
  "netAmountRials" BIGINT NOT NULL,
  "status" VARCHAR(20) NOT NULL DEFAULT 'READY',
  "payoutReference" VARCHAR(160),
  "payoutNote" VARCHAR(1000),
  "createdByUserId" UUID,
  "paidByUserId" UUID,
  "paidAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "seller_settlements_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "seller_settlements_sellerOrderId_key" UNIQUE ("sellerOrderId"),
  CONSTRAINT "seller_settlements_sellerOrderId_fkey" FOREIGN KEY ("sellerOrderId") REFERENCES "seller_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "seller_settlements_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "seller_settlements_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "seller_stores"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "seller_settlements_amounts_check" CHECK ("grossAmountRials" >= 0 AND "commissionRials" >= 0 AND "netAmountRials" >= 0 AND "commissionRials" + "netAmountRials" = "grossAmountRials"),
  CONSTRAINT "seller_settlements_commission_bps_check" CHECK ("commissionBps" BETWEEN 0 AND 10000),
  CONSTRAINT "seller_settlements_status_check" CHECK ("status" IN ('READY', 'PAID', 'REVIEW'))
);
CREATE INDEX "seller_settlements_status_createdAt_idx" ON "seller_settlements"("status", "createdAt");
CREATE INDEX "seller_settlements_storeId_status_createdAt_idx" ON "seller_settlements"("storeId", "status", "createdAt");
CREATE INDEX "seller_settlements_orderId_idx" ON "seller_settlements"("orderId");
