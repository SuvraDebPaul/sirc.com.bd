-- CreateTable
CREATE TABLE "site_settings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "phone" TEXT NOT NULL,
    "whatsapp" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "hours" TEXT NOT NULL,
    "deliveryZones" JSONB NOT NULL,
    "freeDeliveryFrom" INTEGER,
    "socialLinks" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "updatedById" TEXT,

    CONSTRAINT "site_settings_pkey" PRIMARY KEY ("id")
);


-- One row only
ALTER TABLE "site_settings" ADD CONSTRAINT "site_settings_single_row" CHECK ("id" = 1);

-- Start from the values that were in config/site.ts and config/commerce.ts
INSERT INTO "site_settings" ("id", "phone", "whatsapp", "email", "address", "hours", "deliveryZones", "freeDeliveryFrom", "socialLinks", "updatedAt")
VALUES (
  1,
  '+8801335487308',
  '8801335487308',
  'sales@sirc.com.bd',
  'Chittagong, Bangladesh',
  'Sat–Thu, 9:00–18:00',
  '[{"id":"chattogram-city","fee":80,"eta":"1–2 working days"},{"id":"dhaka-city","fee":120,"eta":"2–3 working days"},{"id":"rest-of-country","fee":150,"eta":"3–5 working days"}]',
  50000,
  '{"facebook":"","linkedin":"","x":"","instagram":"","youtube":""}',
  CURRENT_TIMESTAMP
);
