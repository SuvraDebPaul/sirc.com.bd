-- AlterTable
ALTER TABLE "site_settings" ADD COLUMN     "quoteAitPercent" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "quoteDeliveryDefault" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "quoteDeliveryOptions" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "quotePaymentDefault" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "quotePaymentOptions" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "quoteVatPercent" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "quoteWarrantyDefault" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "quoteWarrantyOptions" TEXT NOT NULL DEFAULT '';


-- Data: the choices the editor offered so far become the editable starting lists.
UPDATE "site_settings" SET
  "quoteDeliveryOptions" = E'Ready stock: 2–3 working days\n1–2 weeks from purchase order\n3–4 weeks from purchase order\n6–8 weeks from purchase order (import)',
  "quoteWarrantyOptions" = E'1 year manufacturer''s warranty\n2 years manufacturer''s warranty\n3 years manufacturer''s warranty\n6 months service warranty',
  "quotePaymentOptions"  = E'Cash on delivery\n100% advance with purchase order\n50% advance, balance on delivery\nWithin 30 days of delivery (against bill)';
