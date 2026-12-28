-- How many slides the home page shows at most, set by an admin. Hidden slides don't count,
-- so places have no upper end any more (0 still parks a slide while two swap).
ALTER TABLE "site_settings" ADD COLUMN "heroSlidesMax" INTEGER NOT NULL DEFAULT 21;
ALTER TABLE "site_settings" ADD CONSTRAINT "site_settings_heroSlidesMax_3_to_99" CHECK ("heroSlidesMax" BETWEEN 3 AND 99);

ALTER TABLE "hero_slides" DROP CONSTRAINT "hero_slides_position_0_to_9";
ALTER TABLE "hero_slides" ADD CONSTRAINT "hero_slides_position_from_0" CHECK ("position" >= 0);
