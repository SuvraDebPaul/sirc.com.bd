-- CreateEnum
CREATE TYPE "StockReason" AS ENUM ('COUNT', 'RETURN', 'SUPPLIER_RETURN', 'DAMAGED', 'LOST', 'OWN_USE');

-- AlterTable
ALTER TABLE "products" ADD COLUMN     "reorderLevel" INTEGER,
ADD COLUMN     "serialsSince" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "stock_adjustments" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "reason" "StockReason" NOT NULL,
    "date" DATE NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitCost" INTEGER,
    "serials" TEXT,
    "notes" TEXT,
    "staffId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stock_adjustments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_serials" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "serial" TEXT NOT NULL,
    "purchaseId" TEXT,
    "addedById" TEXT,
    "deliveryId" TEXT,
    "removedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "stock_serials_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "stock_adjustments_productId_date_idx" ON "stock_adjustments"("productId", "date");

-- CreateIndex
CREATE INDEX "stock_serials_serial_idx" ON "stock_serials"("serial");

-- CreateIndex
CREATE INDEX "stock_serials_purchaseId_idx" ON "stock_serials"("purchaseId");

-- CreateIndex
CREATE INDEX "stock_serials_deliveryId_idx" ON "stock_serials"("deliveryId");

-- CreateIndex
CREATE INDEX "stock_serials_addedById_idx" ON "stock_serials"("addedById");

-- CreateIndex
CREATE INDEX "stock_serials_removedById_idx" ON "stock_serials"("removedById");

-- CreateIndex
CREATE UNIQUE INDEX "stock_serials_productId_serial_key" ON "stock_serials"("productId", "serial");

-- AddForeignKey
ALTER TABLE "stock_adjustments" ADD CONSTRAINT "stock_adjustments_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_adjustments" ADD CONSTRAINT "stock_adjustments_staffId_fkey" FOREIGN KEY ("staffId") REFERENCES "staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_serials" ADD CONSTRAINT "stock_serials_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_serials" ADD CONSTRAINT "stock_serials_purchaseId_fkey" FOREIGN KEY ("purchaseId") REFERENCES "purchases"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_serials" ADD CONSTRAINT "stock_serials_addedById_fkey" FOREIGN KEY ("addedById") REFERENCES "stock_adjustments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_serials" ADD CONSTRAINT "stock_serials_deliveryId_fkey" FOREIGN KEY ("deliveryId") REFERENCES "deliveries"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_serials" ADD CONSTRAINT "stock_serials_removedById_fkey" FOREIGN KEY ("removedById") REFERENCES "stock_adjustments"("id") ON DELETE SET NULL ON UPDATE CASCADE;
