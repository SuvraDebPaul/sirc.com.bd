-- Reordering the home slider swaps two positions inside one transaction. Positions are
-- unique, so one slide is parked at 0 for the duration of the swap; 0 is never committed
-- by the app (real slots are still 1-9, and there can be at most 9 of them plus the park).
ALTER TABLE "featured_products" DROP CONSTRAINT "featured_position_1_to_9";
ALTER TABLE "featured_products" ADD CONSTRAINT "featured_position_0_to_9" CHECK ("position" BETWEEN 0 AND 9);
