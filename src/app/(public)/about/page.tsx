// src/app/(public)/about/page.tsx
// Company page. Figures come from the live catalogue; anything else about the business
// (name, founding year, headline figures, values) is edited on /admin/settings and hidden
// while empty.
import {
  BadgeCheck,
  Building2,
  FileCheck2,
  HardHat,
  LifeBuoy,
  Wrench,
} from "lucide-react";
import type { Metadata } from "next";
import { CatalogHero, HeroIconBadge } from "@/components/catalog/catalog-hero";
import { SectionHeading } from "@/components/catalog/section-heading";
import { HeroPicture } from "@/components/catalog/showcase-picture";
import { ContactCard, LinkCard } from "@/components/content/parts";
import { BrandStrip, IndustryShelf } from "@/components/home/home-sections";
import { Container } from "@/components/layout/container";
import { iconByName } from "@/config/category-icons";
import { pagePicture } from "@/config/showcase";
import { siteConfig } from "@/config/site";
import { getBrands, getCatalogStats } from "@/lib/catalog/data";
import { getPublishedServices, serviceHref } from "@/lib/content/services";
import { getSiteSettings } from "@/lib/settings";

export const metadata: Metadata = {
  title: "About us",
  description:
    "SIRC Engineering supplies test and measurement instruments and provides calibration, testing and inspection services to industry across Bangladesh.",
  alternates: { canonical: "/about" },
};

const valueIcons = [BadgeCheck, HardHat, FileCheck2, LifeBuoy];

export default async function AboutPage() {
  const [stats, brands, services, { company }] = await Promise.all([
    getCatalogStats(),
    getBrands(),
    getPublishedServices(),
    getSiteSettings(),
  ]);
  const values = company.values;

  return (
    <>
      <CatalogHero
        crumbs={[{ label: "About us" }]}
        badge={
          <HeroIconBadge>
            <Building2 />
          </HeroIconBadge>
        }
        eyebrow="About us"
        title={`About ${company.legalName || siteConfig.name}`}
        description={siteConfig.description}
        stats={[
          ...(company.foundedYear
            ? [{ value: company.foundedYear, label: "Since" }]
            : []),
          { value: stats.products, label: "Instruments" },
          { value: stats.brands, label: "Brands" },
          ...company.stats,
        ]}
        image={
          <HeroPicture
            picture={pagePicture("about")}
            alt="Recorder, multimeter, thermal camera and clamp meter"
          />
        }
      />

      <Container className="grid gap-10 py-12 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-14 lg:py-16">
        <div className="max-w-3xl space-y-4 text-lg leading-relaxed text-muted-foreground">
          <p>
            We are an engineering company that both supplies instruments and
            uses them. The same team that recommends a meter or a tester also
            calibrates, tests and inspects for plants, utilities, hospitals and
            laboratories, so the advice you get comes from work done in the
            field, not from a brochure.
          </p>
          <p>
            That is the whole idea: one partner for the instrument, its
            calibration, and the measurements you need to make with it. Buy a
            single meter with cash on delivery, or hand us a site-wide testing
            and calibration programme.
          </p>
        </div>
        <aside className="lg:row-span-2">
          <ContactCard
            action={{ label: "Request a quotation", href: "/request-quote" }}
          />
        </aside>

        {values.length ? (
          <section aria-labelledby="values" className="min-w-0">
            <h2
              id="values"
              className="font-heading text-xl font-semibold tracking-tight sm:text-2xl"
            >
              What you can expect from us
            </h2>
            <ul className="mt-6 grid gap-4 sm:grid-cols-2">
              {values.map((v, i) => {
                const Icon = valueIcons[i % valueIcons.length];
                return (
                  <li key={v.title} className="rounded-2xl border bg-card p-5">
                    <span className="grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
                      <Icon className="size-5" aria-hidden="true" />
                    </span>
                    <h3 className="mt-4 font-heading font-semibold">
                      {v.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                      {v.body}
                    </p>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}
      </Container>

      <section
        aria-labelledby="about-services"
        className="border-t bg-muted/30"
      >
        <Container className="py-12 lg:py-16">
          <SectionHeading
            id="about-services"
            eyebrow="What we do"
            title="Core services"
            action={{ label: "All solutions", href: "/solutions" }}
          />
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {services.map((s) => (
              <li key={s.slug}>
                <LinkCard
                  href={serviceHref(s.slug)}
                  icon={iconByName(s.icon, Wrench)}
                  cover={s.coverImage}
                  title={s.title}
                  text={s.summary}
                />
              </li>
            ))}
          </ul>
        </Container>
      </section>

      <IndustryShelf eyebrow="Who we work with" title="Industries" take={12} />
      <BrandStrip brands={brands} />
    </>
  );
}
