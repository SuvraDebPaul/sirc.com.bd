-- CreateEnum
CREATE TYPE "WarrantyKind" AS ENUM ('PRODUCT', 'REPAIR');

-- AlterEnum
ALTER TYPE "ActivitySubject" ADD VALUE 'WARRANTY';

-- AlterTable
ALTER TABLE "site_settings" ADD COLUMN     "repairWarrantyMonths" INTEGER NOT NULL DEFAULT 6,
ADD COLUMN     "repairWarrantyTerms" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "warrantyMonths" INTEGER NOT NULL DEFAULT 12,
ADD COLUMN     "warrantyTerms" TEXT NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE "warranty_certificates" (
    "id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "kind" "WarrantyKind" NOT NULL,
    "customerId" TEXT,
    "deliveryId" TEXT,
    "productId" TEXT,
    "name" TEXT NOT NULL,
    "company" TEXT,
    "phone" TEXT NOT NULL,
    "address" TEXT,
    "productName" TEXT NOT NULL,
    "brand" TEXT,
    "model" TEXT,
    "serials" TEXT NOT NULL,
    "issueDate" DATE NOT NULL,
    "startDate" DATE NOT NULL,
    "months" INTEGER NOT NULL,
    "endDate" DATE NOT NULL,
    "serviceDate" DATE,
    "jobRef" TEXT,
    "workDone" TEXT,
    "partsReplaced" TEXT,
    "terms" TEXT NOT NULL,
    "signedById" TEXT,
    "createdById" TEXT,
    "voidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "warranty_certificates_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "warranty_certificates_number_key" ON "warranty_certificates"("number");

-- CreateIndex
CREATE INDEX "warranty_certificates_customerId_idx" ON "warranty_certificates"("customerId");

-- CreateIndex
CREATE INDEX "warranty_certificates_deliveryId_idx" ON "warranty_certificates"("deliveryId");

-- CreateIndex
CREATE INDEX "warranty_certificates_productId_idx" ON "warranty_certificates"("productId");

-- CreateIndex
CREATE INDEX "warranty_certificates_endDate_idx" ON "warranty_certificates"("endDate");

-- AddForeignKey
ALTER TABLE "warranty_certificates" ADD CONSTRAINT "warranty_certificates_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "warranty_certificates" ADD CONSTRAINT "warranty_certificates_deliveryId_fkey" FOREIGN KEY ("deliveryId") REFERENCES "deliveries"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "warranty_certificates" ADD CONSTRAINT "warranty_certificates_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "warranty_certificates" ADD CONSTRAINT "warranty_certificates_signedById_fkey" FOREIGN KEY ("signedById") REFERENCES "staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "warranty_certificates" ADD CONSTRAINT "warranty_certificates_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;
