-- Featured products: single price -> price range (keeps existing values)
ALTER TABLE "featured_products" RENAME COLUMN "price" TO "priceMin";
ALTER TABLE "featured_products" RENAME COLUMN "compareAtPrice" TO "priceMax";
ALTER TABLE "featured_products" ADD CONSTRAINT "featured_price_range_valid" CHECK ("priceMax" IS NULL OR "priceMax" >= "priceMin");
