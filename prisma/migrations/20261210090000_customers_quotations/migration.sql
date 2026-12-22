-- CreateEnum
CREATE TYPE "QuotationStatus" AS ENUM ('DRAFT', 'SENT', 'ACCEPTED', 'DECLINED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "ActivitySubject" ADD VALUE 'CUSTOMER';
ALTER TYPE "ActivitySubject" ADD VALUE 'QUOTATION';

-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "customerId" TEXT,
ADD COLUMN     "discount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "vatAmount" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "quote_requests" ADD COLUMN     "customerId" TEXT;

-- AlterTable
ALTER TABLE "site_settings" ADD COLUMN     "alertEmails" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "quoteTerms" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "quoteValidDays" INTEGER NOT NULL DEFAULT 15;

-- CreateTable
CREATE TABLE "customers" (
    "id" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "company" TEXT,
    "email" TEXT,
    "city" TEXT,
    "address" TEXT,
    "followUpAt" TIMESTAMP(3),
    "followUpNote" TEXT,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "customers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quotations" (
    "id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "status" "QuotationStatus" NOT NULL DEFAULT 'DRAFT',
    "customerId" TEXT NOT NULL,
    "quoteRequestId" TEXT,
    "orderId" TEXT,
    "name" TEXT NOT NULL,
    "company" TEXT,
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "address" TEXT,
    "subtotal" INTEGER NOT NULL,
    "discount" INTEGER NOT NULL DEFAULT 0,
    "deliveryFee" INTEGER NOT NULL DEFAULT 0,
    "vatPercent" INTEGER NOT NULL DEFAULT 0,
    "vatAmount" INTEGER NOT NULL DEFAULT 0,
    "total" INTEGER NOT NULL,
    "validUntil" DATE NOT NULL,
    "deliveryTime" TEXT,
    "warranty" TEXT,
    "paymentTerms" TEXT,
    "terms" TEXT,
    "publicToken" TEXT NOT NULL,
    "sentAt" TIMESTAMP(3),
    "viewedAt" TIMESTAMP(3),
    "acceptedAt" TIMESTAMP(3),
    "acceptNote" TEXT,
    "declinedAt" TIMESTAMP(3),
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "quotations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quotation_items" (
    "id" TEXT NOT NULL,
    "quotationId" TEXT NOT NULL,
    "productId" TEXT,
    "position" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "details" TEXT,
    "quantity" INTEGER NOT NULL,
    "unitPrice" INTEGER NOT NULL,
    "lineTotal" INTEGER NOT NULL,

    CONSTRAINT "quotation_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "customers_phone_key" ON "customers"("phone");

-- CreateIndex
CREATE INDEX "customers_followUpAt_idx" ON "customers"("followUpAt");

-- CreateIndex
CREATE INDEX "customers_lastSeenAt_idx" ON "customers"("lastSeenAt");

-- CreateIndex
CREATE UNIQUE INDEX "quotations_number_key" ON "quotations"("number");

-- CreateIndex
CREATE UNIQUE INDEX "quotations_orderId_key" ON "quotations"("orderId");

-- CreateIndex
CREATE UNIQUE INDEX "quotations_publicToken_key" ON "quotations"("publicToken");

-- CreateIndex
CREATE INDEX "quotations_status_createdAt_idx" ON "quotations"("status", "createdAt");

-- CreateIndex
CREATE INDEX "quotations_customerId_idx" ON "quotations"("customerId");

-- CreateIndex
CREATE INDEX "quotations_quoteRequestId_idx" ON "quotations"("quoteRequestId");

-- CreateIndex
CREATE INDEX "quotation_items_quotationId_idx" ON "quotation_items"("quotationId");

-- CreateIndex
CREATE INDEX "quotation_items_productId_idx" ON "quotation_items"("productId");

-- CreateIndex
CREATE INDEX "orders_customerId_idx" ON "orders"("customerId");

-- CreateIndex
CREATE INDEX "quote_requests_customerId_idx" ON "quote_requests"("customerId");

-- AddForeignKey
ALTER TABLE "quote_requests" ADD CONSTRAINT "quote_requests_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotations" ADD CONSTRAINT "quotations_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotations" ADD CONSTRAINT "quotations_quoteRequestId_fkey" FOREIGN KEY ("quoteRequestId") REFERENCES "quote_requests"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotations" ADD CONSTRAINT "quotations_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotations" ADD CONSTRAINT "quotations_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotation_items" ADD CONSTRAINT "quotation_items_quotationId_fkey" FOREIGN KEY ("quotationId") REFERENCES "quotations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quotation_items" ADD CONSTRAINT "quotation_items_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Customer records for everyone who has already ordered or asked for a quote, one per phone
-- number: latest name, latest non-empty company/email/city/address.
WITH contacts AS (
  SELECT "phone", "name", "company", "email", "district" AS "city", "address", "createdAt" FROM "orders"
  UNION ALL
  SELECT "phone", "name", "company", "email", "city", NULL, "createdAt" FROM "quote_requests"
)
INSERT INTO "customers" ("id", "phone", "name", "company", "email", "city", "address", "lastSeenAt", "createdAt", "updatedAt")
SELECT
  gen_random_uuid()::text,
  "phone",
  (array_agg("name" ORDER BY "createdAt" DESC))[1],
  (array_agg("company" ORDER BY "createdAt" DESC) FILTER (WHERE "company" IS NOT NULL AND "company" <> ''))[1],
  (array_agg("email" ORDER BY "createdAt" DESC) FILTER (WHERE "email" IS NOT NULL AND "email" <> ''))[1],
  (array_agg("city" ORDER BY "createdAt" DESC) FILTER (WHERE "city" IS NOT NULL AND "city" <> ''))[1],
  (array_agg("address" ORDER BY "createdAt" DESC) FILTER (WHERE "address" IS NOT NULL AND "address" <> ''))[1],
  max("createdAt"),
  min("createdAt"),
  now()
FROM contacts
GROUP BY "phone";

UPDATE "orders" o SET "customerId" = c."id" FROM "customers" c WHERE c."phone" = o."phone";
UPDATE "quote_requests" q SET "customerId" = c."id" FROM "customers" c WHERE c."phone" = q."phone";

-- Sensible starting values for the new settings
UPDATE "site_settings" SET
  "alertEmails" = "email",
  "quoteTerms" = 'Prices are in Bangladeshi taka (BDT).' || E'\n' || 'Delivery charges are as stated above; installation and training are quoted separately.' || E'\n' || 'Goods once delivered are covered by the manufacturer''s warranty and our returns policy.'
WHERE "id" = 1;
