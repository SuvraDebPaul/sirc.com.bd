-- AlterTable
ALTER TABLE "products" ADD COLUMN     "countryOfOrigin" TEXT;

-- AlterTable
ALTER TABLE "quotation_items" ADD COLUMN     "brand" TEXT,
ADD COLUMN     "highlights" TEXT,
ADD COLUMN     "imageUrl" TEXT,
ADD COLUMN     "inTheBox" TEXT,
ADD COLUMN     "model" TEXT,
ADD COLUMN     "origin" TEXT,
ADD COLUMN     "taxable" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "unit" TEXT;

-- AlterTable
ALTER TABLE "quotations" ADD COLUMN     "adjustment" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "adjustmentLabel" TEXT,
ADD COLUMN     "discountPercent" DOUBLE PRECISION,
ADD COLUMN     "quoteDate" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "reference" TEXT;

-- AlterTable
ALTER TABLE "site_settings" ADD COLUMN     "quoteNotes" TEXT NOT NULL DEFAULT '';


-- Data -------------------------------------------------------------------------------

-- Existing quotations: their date is the day they were made (Bangladesh time).
UPDATE "quotations"
SET "quoteDate" = ("createdAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Dhaka')::date;

-- The customer note used on SIRC's Zoho quotations.
UPDATE "site_settings"
SET "quoteNotes" = 'Thank you for your trust in SIRC Engineering. Our commitment is to provide you with the best solutions and support.'
WHERE "id" = 1 AND "quoteNotes" = '';
