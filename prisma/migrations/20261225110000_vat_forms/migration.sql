-- CreateEnum
CREATE TYPE "VatFormKind" AS ENUM ('INVOICE', 'CREDIT');

-- AlterTable
ALTER TABLE "invoices" ADD COLUMN     "vatIncluded" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "site_settings" ADD COLUMN     "vatAddress" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "vatBin" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "vatName" TEXT NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE "vat_forms" (
    "id" TEXT NOT NULL,
    "kind" "VatFormKind" NOT NULL,
    "fiscalYear" TEXT NOT NULL,
    "serial" INTEGER NOT NULL,
    "issuedAt" TIMESTAMP(3) NOT NULL,
    "invoiceId" TEXT,
    "creditNoteId" TEXT,
    "againstId" TEXT,
    "sellerName" TEXT NOT NULL,
    "sellerBin" TEXT NOT NULL,
    "sellerAddress" TEXT NOT NULL,
    "buyerName" TEXT NOT NULL,
    "buyerBin" TEXT,
    "buyerAddress" TEXT,
    "destination" TEXT,
    "vehicle" TEXT,
    "reason" TEXT,
    "signerName" TEXT NOT NULL,
    "signerDesignation" TEXT,
    "vatPercent" DOUBLE PRECISION NOT NULL,
    "included" BOOLEAN NOT NULL DEFAULT false,
    "lines" JSONB NOT NULL,
    "value" INTEGER NOT NULL,
    "vatAmount" INTEGER NOT NULL,
    "cancelledAt" TIMESTAMP(3),
    "cancelReason" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "vat_forms_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "vat_forms_issuedAt_idx" ON "vat_forms"("issuedAt");

-- CreateIndex
CREATE INDEX "vat_forms_invoiceId_idx" ON "vat_forms"("invoiceId");

-- CreateIndex
CREATE INDEX "vat_forms_creditNoteId_idx" ON "vat_forms"("creditNoteId");

-- CreateIndex
CREATE UNIQUE INDEX "vat_forms_kind_fiscalYear_serial_key" ON "vat_forms"("kind", "fiscalYear", "serial");

-- AddForeignKey
ALTER TABLE "vat_forms" ADD CONSTRAINT "vat_forms_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "invoices"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vat_forms" ADD CONSTRAINT "vat_forms_creditNoteId_fkey" FOREIGN KEY ("creditNoteId") REFERENCES "credit_notes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vat_forms" ADD CONSTRAINT "vat_forms_againstId_fkey" FOREIGN KEY ("againstId") REFERENCES "vat_forms"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "vat_forms" ADD CONSTRAINT "vat_forms_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

