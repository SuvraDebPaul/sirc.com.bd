-- Hand-picked hero spec tiles
ALTER TABLE "featured_products" ADD COLUMN "highlights" JSONB NOT NULL DEFAULT '[]';
