// src/app/(public)/activities/page.tsx
// Field work, written in the back office (/admin/activities). Static; refreshed on save.
import { HardHat } from "lucide-react";
import type { Metadata } from "next";
import { CatalogHero, HeroIconBadge } from "@/components/catalog/catalog-hero";
import { LinkCard } from "@/components/content/parts";
import { Container } from "@/components/layout/container";
import { activityHref, getPublishedActivities } from "@/lib/content/activities";

export const metadata: Metadata = {
  title: "Activities",
  description:
    "Field work by SIRC Engineering: testing, inspection and audits on site, and what each job involves.",
  alternates: { canonical: "/activities" },
};

export default async function ActivitiesPage() {
  const activities = await getPublishedActivities();
  return (
    <>
      <CatalogHero
        crumbs={[{ label: "Activities" }]}
        badge={
          <HeroIconBadge>
            <HardHat />
          </HeroIconBadge>
        }
        eyebrow="Resources"
        title="Activities"
        description="The field work our engineers carry out, and what each job involves from arrival to report."
      />
      <Container className="py-12 lg:py-16">
        {activities.length ? (
          <ul className="grid gap-4 sm:grid-cols-2">
            {activities.map((a) => (
              <li key={a.slug}>
                <LinkCard
                  href={activityHref(a.slug)}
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
    </>
  );
}
