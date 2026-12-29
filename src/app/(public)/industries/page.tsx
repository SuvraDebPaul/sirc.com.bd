// src/app/(public)/industries/page.tsx

import type { Metadata } from "next";
import { CatalogHero } from "@/components/catalog/catalog-hero";
import { HeroPicture } from "@/components/catalog/showcase-picture";
import { LinkCard } from "@/components/content/parts";
import { BrandStrip } from "@/components/home/home-sections";
import { Container } from "@/components/layout/container";
import { ListJsonLd } from "@/components/seo/json-ld";
import { industryIcon } from "@/config/category-icons";
import { industryHref } from "@/config/menus/industries-menu";
import { pagePicture } from "@/config/showcase";
import { getBrands } from "@/lib/catalog/data";
import { getPublishedIndustries } from "@/lib/content/industries";
import { openGraph } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Test instruments & services by industry",
  description:
    "Instruments, calibration and testing for power, textiles, pharma, oil and gas, manufacturing, construction, food and more across Bangladesh.",
  alternates: { canonical: "/industries" },
  openGraph: openGraph({ url: "/industries" }),
};

export default async function IndustriesPage() {
  // Cached; refreshed when an industry is saved in the back office
  const [industries, brands] = await Promise.all([
    getPublishedIndustries(),
    getBrands(),
  ]);
  return (
    <>
      <ListJsonLd
        name="Industries we serve"
        path="/industries"
        items={industries.map((i) => ({
          name: i.name,
          href: industryHref(i.slug),
        }))}
      />
      <CatalogHero
        crumbs={[{ label: "Industries" }]}
        eyebrow="Industries"
        title="Industries we serve"
        description="Every sector measures different things and answers to different auditors. Find the instruments and services that fit yours."
        image={
          <HeroPicture
            picture={pagePicture("industries")}
            alt="Flue gas analyser, cable fault locator, thermal camera and gas flow analyser"
          />
        }
      />
      <Container className="py-12 lg:py-16">
        <h2 className="sr-only">All industries</h2>
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {industries.map((i) => (
            <li key={i.slug}>
              <LinkCard
                href={industryHref(i.slug)}
                icon={industryIcon(i.icon)}
                cover={i.coverImage}
                title={i.name}
                text={i.summary}
              />
            </li>
          ))}
        </ul>
      </Container>
      <BrandStrip brands={brands} />
    </>
  );
}
