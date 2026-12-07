// src/app/(public)/industries/page.tsx
import { Factory } from "lucide-react";
import type { Metadata } from "next";
import { CatalogHero, HeroIconBadge } from "@/components/catalog/catalog-hero";
import { LinkCard } from "@/components/content/parts";
import { Container } from "@/components/layout/container";
import { industryHref, industryIcon } from "@/config/menus/industries-menu";
import { getPublishedIndustries } from "@/lib/content/industries";

export const metadata: Metadata = {
  title: "Industries we serve",
  description:
    "Instruments, calibration and testing for power, textiles, pharma, oil and gas, manufacturing, construction, food and more across Bangladesh.",
  alternates: { canonical: "/industries" },
};

export default async function IndustriesPage() {
  // Cached; refreshed when an industry is saved in the back office
  const industries = await getPublishedIndustries();
  return (
    <>
      <CatalogHero
        crumbs={[{ label: "Industries" }]}
        badge={
          <HeroIconBadge>
            <Factory />
          </HeroIconBadge>
        }
        eyebrow="Industries"
        title="Industries we serve"
        description="Every sector measures different things and answers to different auditors. Find the instruments and services that fit yours."
      />
      <Container className="py-12 lg:py-16">
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {industries.map((i) => (
            <li key={i.slug}>
              <LinkCard
                href={industryHref(i.slug)}
                icon={industryIcon(i.icon)}
                title={i.name}
                text={i.summary}
              />
            </li>
          ))}
        </ul>
      </Container>
    </>
  );
}
