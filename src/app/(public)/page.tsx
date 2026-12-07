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
import { JsonLd, organizationLd, websiteLd } from "@/components/seo/json-ld";
import {
  getBrands,
  getCatalogStats,
  getCategoryTree,
  getReadyToShip,
} from "@/lib/catalog/data";
import { getHeroSlides } from "@/lib/catalog/hero";
import { getSiteSettings } from "@/lib/settings";

export default async function Home() {
  const [slides, tree, ready, brands, stats, settings] = await Promise.all([
    getHeroSlides(),
    getCategoryTree(),
    getReadyToShip(8),
    getBrands(),
    getCatalogStats(),
    getSiteSettings(),
  ]);

  return (
    <>
      {/* Who we are, for search engines (name, logo, contact, social profiles, search box) */}
      <JsonLd data={[organizationLd(settings), websiteLd()]} />
      {slides.length > 0 && <HeroSlider slides={slides} />}
      <CategoryStrip tree={tree} />
      <ReadyToShip products={ready} />
      <ServicesGrid />
      <BrandStrip brands={brands} stats={stats} />
    </>
  );
}
