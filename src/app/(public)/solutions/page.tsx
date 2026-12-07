// src/app/(public)/solutions/page.tsx
// Overview: core services (how we work) and solution areas (what we test).
import { Wrench } from "lucide-react";
import type { Metadata } from "next";
import { CatalogHero, HeroIconBadge } from "@/components/catalog/catalog-hero";
import { SectionHeading } from "@/components/catalog/section-heading";
import { LinkCard } from "@/components/content/parts";
import { Container } from "@/components/layout/container";
import { iconByName } from "@/config/category-icons";
import { solutionHref, solutionIcon } from "@/config/menus/solutions-menu";
import { getPublishedServices, serviceHref } from "@/lib/content/services";
import { getPublishedSolutions } from "@/lib/content/solutions";

export const metadata: Metadata = {
  title: "Solutions & services",
  description:
    "Calibration, electrical testing, thermography, energy audits and inspection services across Bangladesh, from SIRC Engineering.",
  alternates: { canonical: "/solutions" },
};

export default async function SolutionsPage() {
  // Cached; refreshed when a solution area or service is saved in the back office
  const [areas, services] = await Promise.all([
    getPublishedSolutions(),
    getPublishedServices(),
  ]);
  return (
    <>
      <CatalogHero
        crumbs={[{ label: "Solutions" }]}
        badge={
          <HeroIconBadge>
            <Wrench />
          </HeroIconBadge>
        }
        eyebrow="Services"
        title="Solutions & services"
        description="Our engineers calibrate, test and inspect the instruments and installations you depend on, on your site or in our lab."
        stats={[
          { value: services.length, label: "Core services" },
          { value: areas.length, label: "Solution areas" },
        ]}
      />

      <Container
        as="section"
        aria-labelledby="services"
        className="py-12 lg:py-16"
      >
        <SectionHeading
          id="services"
          eyebrow="How we work"
          title="Core services"
          text="The services behind every job, from a single certificate to a site-wide contract."
        />
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {services.map((s) => (
            <li key={s.slug}>
              <LinkCard
                href={serviceHref(s.slug)}
                icon={iconByName(s.icon, Wrench)}
                title={s.title}
                text={s.summary}
              />
            </li>
          ))}
        </ul>
      </Container>

      <section aria-labelledby="areas" className="border-t bg-muted/30">
        <Container className="py-12 lg:py-16">
          <SectionHeading
            id="areas"
            eyebrow="What we test"
            title="Solution areas"
            text="Testing, inspection and monitoring grouped by the kind of plant or problem."
          />
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {areas.map((a) => (
              <li key={a.slug}>
                <LinkCard
                  href={solutionHref(a.slug)}
                  icon={solutionIcon(a.icon)}
                  eyebrow={`${a.services.length} services`}
                  title={a.name}
                  text={a.summary}
                />
              </li>
            ))}
          </ul>
        </Container>
      </section>
    </>
  );
}
