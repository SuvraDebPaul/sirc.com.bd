-- Customers' own equipment going back after repair: a challan can be without a sales order,
-- and each repair job knows the challan line it went back on.
ALTER TABLE "deliveries" ALTER COLUMN "orderId" DROP NOT NULL;

ALTER TABLE "repair_jobs" ADD COLUMN "deliveryItemId" TEXT;

CREATE INDEX "repair_jobs_deliveryItemId_idx" ON "repair_jobs"("deliveryItemId");

ALTER TABLE "repair_jobs" ADD CONSTRAINT "repair_jobs_deliveryItemId_fkey" FOREIGN KEY ("deliveryItemId") REFERENCES "delivery_items"("id") ON DELETE SET NULL ON UPDATE CASCADE;
