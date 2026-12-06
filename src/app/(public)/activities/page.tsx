// src/app/(public)/activities/page.tsx
import { HardHat } from "lucide-react";
import type { Metadata } from "next";
import { CatalogHero, HeroIconBadge } from "@/components/catalog/catalog-hero";
import { LinkCard } from "@/components/content/parts";
import { Container } from "@/components/layout/container";
import { activities } from "@/content/activities";

export const metadata: Metadata = {
  title: "Activities",
  description:
    "Field work by SIRC Engineering: transformer testing, earth testing, thermal inspection and energy audits.",
  alternates: { canonical: "/activities" },
};

export default function ActivitiesPage() {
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
        <ul className="grid gap-4 sm:grid-cols-2">
          {activities.map((a) => (
            <li key={a.slug}>
              <LinkCard
                href={`/activities/${a.slug}`}
                eyebrow={a.kind}
                title={a.title}
                text={a.summary}
              />
            </li>
          ))}
        </ul>
      </Container>
    </>
  );
}
