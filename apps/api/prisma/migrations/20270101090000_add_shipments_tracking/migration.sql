-- Non-destructive: adds shipment and tracking tables only.
CREATE TYPE "ShipmentStatus" AS ENUM ('PREPARING', 'READY_TO_SHIP', 'SHIPPED', 'IN_TRANSIT', 'DELIVERED', 'RETURNED', 'FAILED');

CREATE TABLE "shipments" (
  "id" UUID NOT NULL,
  "sellerOrderId" UUID NOT NULL,
  "status" "ShipmentStatus" NOT NULL DEFAULT 'PREPARING',
  "carrierName" VARCHAR(120),
  "carrierService" VARCHAR(120),
  "trackingCode" VARCHAR(120),
  "packageCount" INTEGER NOT NULL DEFAULT 1,
  "totalWeightGrams" INTEGER,
  "notes" TEXT,
  "shippedAt" TIMESTAMPTZ(3),
  "deliveredAt" TIMESTAMPTZ(3),
  "returnedAt" TIMESTAMPTZ(3),
  "createdByUserId" UUID,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "shipments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "shipment_tracking_events" (
  "id" UUID NOT NULL,
  "shipmentId" UUID NOT NULL,
  "status" "ShipmentStatus" NOT NULL,
  "location" VARCHAR(200),
  "note" VARCHAR(1000),
  "occurredAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdById" UUID,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "shipment_tracking_events_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "shipments_sellerOrderId_createdAt_idx" ON "shipments"("sellerOrderId", "createdAt");
CREATE INDEX "shipments_status_createdAt_idx" ON "shipments"("status", "createdAt");
CREATE INDEX "shipments_trackingCode_idx" ON "shipments"("trackingCode");
CREATE INDEX "shipment_tracking_events_shipmentId_occurredAt_idx" ON "shipment_tracking_events"("shipmentId", "occurredAt");

ALTER TABLE "shipments" ADD CONSTRAINT "shipments_sellerOrderId_fkey" FOREIGN KEY ("sellerOrderId") REFERENCES "seller_orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "shipment_tracking_events" ADD CONSTRAINT "shipment_tracking_events_shipmentId_fkey" FOREIGN KEY ("shipmentId") REFERENCES "shipments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
