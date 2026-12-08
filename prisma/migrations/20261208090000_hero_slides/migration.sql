-- The home slider becomes product-group slides: each slide has its own title, text and
-- group photo, and lists the models (products) it covers. Existing slides are carried over:
-- the product's name becomes the title, its summary (or the old tagline) the text, and the
-- product itself becomes the slide's first model. The old featured_products table goes.

-- CreateTable
CREATE TABLE "hero_slides" (
    "id" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "tagline" TEXT NOT NULL DEFAULT '',
    "priceMin" INTEGER,
    "priceMax" INTEGER,
    "image" TEXT NOT NULL,
    "highlights" JSONB NOT NULL DEFAULT '[]',
    "linkHref" TEXT NOT NULL DEFAULT '',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "hero_slides_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hero_slide_products" (
    "slideId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "hero_slide_products_pkey" PRIMARY KEY ("slideId","productId")
);

-- CreateIndex
CREATE UNIQUE INDEX "hero_slides_position_key" ON "hero_slides"("position");

-- CreateIndex
CREATE INDEX "hero_slides_active_position_idx" ON "hero_slides"("active", "position");

-- CreateIndex
CREATE INDEX "hero_slide_products_productId_idx" ON "hero_slide_products"("productId");

-- AddForeignKey
ALTER TABLE "hero_slide_products" ADD CONSTRAINT "hero_slide_products_slideId_fkey" FOREIGN KEY ("slideId") REFERENCES "hero_slides"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hero_slide_products" ADD CONSTRAINT "hero_slide_products_productId_fkey" FOREIGN KEY ("productId") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Slots 1-9; 0 parks a slide while two swap places (positions are unique)
ALTER TABLE "hero_slides" ADD CONSTRAINT "hero_slides_position_0_to_9" CHECK ("position" BETWEEN 0 AND 9);
ALTER TABLE "hero_slides" ADD CONSTRAINT "hero_slides_price_range_valid" CHECK ("priceMax" IS NULL OR ("priceMin" IS NOT NULL AND "priceMax" >= "priceMin"));

-- Carry the existing slides over
INSERT INTO "hero_slides" ("id", "position", "title", "text", "tagline", "priceMin", "priceMax", "image", "highlights", "linkHref", "active", "createdAt", "updatedAt")
SELECT f."id", f."position", p."name", COALESCE(NULLIF(p."summary", ''), f."tagline"), f."tagline", f."priceMin", f."priceMax", f."heroImage", f."highlights", '/product/' || p."slug", f."active", f."createdAt", f."updatedAt"
FROM "featured_products" f
JOIN "products" p ON p."id" = f."productId";

INSERT INTO "hero_slide_products" ("slideId", "productId", "position")
SELECT f."id", f."productId", 1
FROM "featured_products" f;

-- DropTable
DROP TABLE "featured_products";
