-- Non-destructive: adds seller payout request table.
CREATE TABLE "seller_payout_requests" (
  "id" UUID NOT NULL,
  "storeId" UUID NOT NULL,
  "requestedById" UUID NOT NULL,
  "amountRials" BIGINT NOT NULL,
  "currency" VARCHAR(3) NOT NULL DEFAULT 'IRR',
  "status" VARCHAR(20) NOT NULL DEFAULT 'PENDING',
  "note" VARCHAR(1000),
  "adminNote" VARCHAR(1000),
  "payoutReference" VARCHAR(160),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "seller_payout_requests_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "seller_payout_requests_storeId_status_createdAt_idx" ON "seller_payout_requests"("storeId", "status", "createdAt");
ALTER TABLE "seller_payout_requests" ADD CONSTRAINT "seller_payout_requests_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "seller_stores"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
