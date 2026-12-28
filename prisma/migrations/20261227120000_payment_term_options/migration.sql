-- The payment terms to pick from, [{ "days": 30, "label": "Net 30" }]; empty: the built-in list
ALTER TABLE "site_settings" ADD COLUMN "paymentTermOptions" JSONB NOT NULL DEFAULT '[]';
