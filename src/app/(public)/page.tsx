// src/app/(public)/page.tsx
// Home: featured slider, then categories, ready-to-ship shelf, popular jobs, services,
// industries, brands and guides.
// Every read is cached ('use cache'), so the page is static until updateTag("catalog").
import type { Metadata } from "next";
import { HeroSlider } from "@/components/home/hero-slider";
import {
  BrandStrip,
  CategoryStrip,
  IndustryShelf,
  LatestGuides,
  PopularJobs,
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
import { openGraph, SITE_TITLE } from "@/lib/seo";
import { getSiteSettings } from "@/lib/settings";

export const metadata: Metadata = {
  title: {
    absolute: `${SITE_TITLE} | Test & Measurement Instruments in Bangladesh`,
  },
  description:
    "Test and measurement instruments from Fluke, Hioki, Megger, Testo and more, with calibration and inspection services across Bangladesh. Cash on delivery.",
  alternates: { canonical: "/" },
  openGraph: openGraph({ url: "/" }),
};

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
      {/* The page's main heading, for search engines and screen readers (the slider titles are h2) */}
      <h1 className="sr-only">
        {SITE_TITLE}: test and measurement instruments in Bangladesh
      </h1>
      {slides.length > 0 && <HeroSlider slides={slides} />}
      <CategoryStrip tree={tree} />
      <ReadyToShip products={ready} />
      <PopularJobs tree={tree} />
      <ServicesGrid />
      <IndustryShelf />
      <BrandStrip brands={brands} stats={stats} />
      <LatestGuides />
    </>
  );
}
