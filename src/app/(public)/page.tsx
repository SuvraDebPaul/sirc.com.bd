// src/app/(public)/page.tsx
// Home: featured slider, then categories, ready-to-ship shelf, services and brands.
// Every read is cached ('use cache'), so the page is static until updateTag("catalog").
import { HeroSlider } from "@/components/home/hero-slider";
import {
  BrandStrip,
  CategoryStrip,
  ReadyToShip,
  ServicesGrid,
} from "@/components/home/home-sections";
import {
  getBrands,
  getCatalogStats,
  getCategoryTree,
  getReadyToShip,
} from "@/lib/catalog/data";
import { getHeroSlides } from "@/lib/catalog/hero";

export default async function Home() {
  const [slides, tree, ready, brands, stats] = await Promise.all([
    getHeroSlides(),
    getCategoryTree(),
    getReadyToShip(8),
    getBrands(),
    getCatalogStats(),
  ]);

  return (
    <>
      {slides.length > 0 && <HeroSlider slides={slides} />}
      <CategoryStrip tree={tree} />
      <ReadyToShip products={ready} />
      <ServicesGrid />
      <BrandStrip brands={brands} stats={stats} />
    </>
  );
}
