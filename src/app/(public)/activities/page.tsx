// src/app/(public)/activities/page.tsx
// Field work, written in the back office (/admin/activities). Static; refreshed on save.
import type { Metadata } from "next";
import { CatalogHero } from "@/components/catalog/catalog-hero";
import { HeroPicture } from "@/components/catalog/showcase-picture";
import { InstrumentShelf } from "@/components/content/instrument-shelf";
import { LinkCard } from "@/components/content/parts";
import { Container } from "@/components/layout/container";
import { pagePicture } from "@/config/showcase";
import { getInstrumentsFor } from "@/lib/catalog/data";
import { activityHref, getPublishedActivities } from "@/lib/content/activities";
import { openGraph } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Field testing & inspection activities",
  description:
    "Field work by SIRC Engineering: testing, inspection and audits on site, and what each job involves, across Bangladesh.",
  alternates: { canonical: "/activities" },
  openGraph: openGraph({ url: "/activities" }),
};

/** Sub-categories of the instruments used in the field. */
const FIELD_KIT = [
  "earth-ground-resistance-testers",
  "thermal-imaging-cameras",
  "power-energy-loggers",
  "insulation-resistance-testers",
];

export default async function ActivitiesPage() {
  const [activities, products] = await Promise.all([
    getPublishedActivities(),
    getInstrumentsFor([], FIELD_KIT),
  ]);
  return (
    <>
      <CatalogHero
        crumbs={[{ label: "Activities" }]}
        eyebrow="Resources"
        title="Activities"
        description="The field work our engineers carry out, and what each job involves from arrival to report."
        image={
          <HeroPicture
            picture={pagePicture("activities")}
            alt="Earth tester, thermal camera and energy logger"
          />
        }
      />
      <Container className="py-12 lg:py-16">
        <h2 className="sr-only">All field work</h2>
        {activities.length ? (
          <ul className="grid gap-5 sm:grid-cols-2">
            {activities.map((a) => (
              <li key={a.slug}>
                <LinkCard
                  href={activityHref(a.slug)}
                  cover={a.coverImage}
                  eyebrow={a.kind || undefined}
                  title={a.title}
                  text={a.summary}
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground">
            Write-ups of our field work are on their way.
          </p>
        )}
      </Container>
      <InstrumentShelf
        products={products}
        title="The instruments behind the work"
        text="What an engineer carries to a site like these, also available to buy."
      />
    </>
  );
}
