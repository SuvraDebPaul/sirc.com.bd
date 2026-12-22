-- AlterTable
ALTER TABLE "orders" ADD COLUMN     "aitAmount" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "quotations" ADD COLUMN     "aitAmount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "aitPercent" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "attention" TEXT,
ADD COLUMN     "notes" TEXT,
ADD COLUMN     "signedById" TEXT,
ADD COLUMN     "subject" TEXT,
ALTER COLUMN "vatPercent" SET DEFAULT 0,
ALTER COLUMN "vatPercent" SET DATA TYPE DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "site_settings" ADD COLUMN     "padBottomMm" INTEGER NOT NULL DEFAULT 25,
ADD COLUMN     "padTopMm" INTEGER NOT NULL DEFAULT 45,
ADD COLUMN     "quoteClosing" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "staff" ADD COLUMN     "designation" TEXT,
ADD COLUMN     "phone" TEXT;

-- CreateTable
CREATE TABLE "document_counters" (
    "key" TEXT NOT NULL,
    "prefix" TEXT NOT NULL,
    "next" INTEGER NOT NULL,
    "digits" INTEGER NOT NULL DEFAULT 7,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "document_counters_pkey" PRIMARY KEY ("key")
);

-- AddForeignKey
ALTER TABLE "quotations" ADD CONSTRAINT "quotations_signedById_fkey" FOREIGN KEY ("signedById") REFERENCES "staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Data -------------------------------------------------------------------------------

-- Quotation numbers continue from Zoho Books (last one used: QT-0011024).
INSERT INTO "document_counters" ("key", "prefix", "next", "digits", "updatedAt")
VALUES ('quotation', 'QT-', 11025, 7, CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;

-- Quotation defaults in the format used on SIRC's Zoho quotations, unless they were edited.
UPDATE "site_settings"
SET
  "quoteValidDays" = CASE WHEN "quoteValidDays" = 15 THEN 10 ELSE "quoteValidDays" END,
  "quoteTerms" = 'Payment Terms:' || E'\n' ||
    'Payment is due in full within three (3) business days of delivery of the equipment and completion of any onsite training.' || E'\n' ||
    'Warranty Policy:' || E'\n' ||
    'A service warranty is provided for the stated period. It covers manufacturing defects and operational failures, not physical damage or misuse.' || E'\n' ||
    'Technical Support & Scope:' || E'\n' ||
    'If a technical issue is reported, our engineering team will carry out an onsite diagnosis within three (3) business days.' || E'\n' ||
    'Delivery & Installation:' || E'\n' ||
    'Standard delivery and laboratory integration are completed within 3 to 7 business days of order confirmation.' || E'\n' ||
    'Quotation Validity:' || E'\n' ||
    'This proposal is valid until the date shown above. Final pricing is subject to stock availability and may change with significant currency exchange rate movements.',
  "quoteClosing" = 'We hope our offer meets your requirements. If you have any questions, please feel free to contact us. We look forward to hearing from you.'
WHERE "id" = 1
  AND "quoteTerms" LIKE 'Prices are in Bangladeshi taka (BDT).%';

UPDATE "site_settings"
SET "quoteClosing" = 'We hope our offer meets your requirements. If you have any questions, please feel free to contact us. We look forward to hearing from you.'
WHERE "id" = 1 AND "quoteClosing" = '';
