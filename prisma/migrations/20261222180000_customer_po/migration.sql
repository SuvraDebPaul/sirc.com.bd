-- AlterTable
ALTER TABLE "payments_received" ADD COLUMN     "poId" TEXT;

-- CreateTable
CREATE TABLE "customer_pos" (
    "id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "customerId" TEXT NOT NULL,
    "quotationId" TEXT NOT NULL,
    "filePublicId" TEXT,
    "fileFormat" TEXT,
    "fileName" TEXT,
    "receivedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "customer_pos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "customer_pos_quotationId_key" ON "customer_pos"("quotationId");

-- CreateIndex
CREATE INDEX "customer_pos_customerId_idx" ON "customer_pos"("customerId");

-- CreateIndex
CREATE INDEX "customer_pos_number_idx" ON "customer_pos"("number");

-- CreateIndex
CREATE INDEX "payments_received_poId_idx" ON "payments_received"("poId");

-- AddForeignKey
ALTER TABLE "payments_received" ADD CONSTRAINT "payments_received_poId_fkey" FOREIGN KEY ("poId") REFERENCES "customer_pos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_pos" ADD CONSTRAINT "customer_pos_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_pos" ADD CONSTRAINT "customer_pos_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "quotations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "customer_pos" ADD CONSTRAINT "customer_pos_receivedById_fkey" FOREIGN KEY ("receivedById") REFERENCES "staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

