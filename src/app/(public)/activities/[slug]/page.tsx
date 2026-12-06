// src/app/(public)/activities/[slug]/page.tsx

import { ArrowRight, HardHat } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CatalogHero, HeroIconBadge } from "@/components/catalog/catalog-hero";
import { Blocks } from "@/components/content/blocks";
import { ContentSkeleton } from "@/components/content/content-skeleton";
import { ContactCard } from "@/components/content/parts";
import { Container } from "@/components/layout/container";
import { activities, getActivity } from "@/content/activities";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return activities.map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const activity = getActivity((await params).slug);
  if (!activity) return { title: "Not found" };
  return {
    title: activity.title,
    description: activity.summary,
    alternates: { canonical: `/activities/${activity.slug}` },
  };
}

export default function ActivityPage({ params }: Props) {
  // params are awaited inside <Suspense> so client navigations get an instant shell
  return (
    <Suspense fallback={<ContentSkeleton />}>
      <ActivityView params={params} />
    </Suspense>
  );
}

async function ActivityView({ params }: Props) {
  const activity = getActivity((await params).slug);
  if (!activity) notFound();
  const others = activities.filter((a) => a.slug !== activity.slug);

  return (
    <>
      <CatalogHero
        crumbs={[
          { label: "Activities", href: "/activities" },
          { label: activity.title },
        ]}
        badge={
          <HeroIconBadge>
            <HardHat />
          </HeroIconBadge>
        }
        eyebrow={activity.kind}
        title={activity.title}
        description={activity.summary}
      />
      <Container className="grid gap-10 py-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-14 lg:py-14">
        <div className="min-w-0 max-w-3xl">
          <Blocks blocks={activity.blocks} />
          <Link
            href={activity.related.href}
            className="mt-10 inline-flex items-center gap-1.5 font-semibold text-primary hover:underline"
          >
            More about {activity.related.label.toLowerCase()}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
        <aside className="space-y-6 lg:sticky lg:top-[calc(var(--header-h)+1.5rem)] lg:self-start">
          <ContactCard
            title="Book this job"
            text="Tell us the site and the equipment, and we'll plan the work around your shutdown."
            action={{ label: "Request a quotation", href: "/request-quote" }}
            whatsappMessage={`Hello SIRC, I'd like to book ${activity.title.toLowerCase()}.`}
          />
          <nav aria-label="Other activities">
            <h2 className="text-sm font-semibold">Other activities</h2>
            <ul className="mt-3 space-y-1.5 text-sm">
              {others.map((a) => (
                <li key={a.slug}>
                  <Link
                    href={`/activities/${a.slug}`}
                    className="text-muted-foreground hover:text-primary"
                  >
                    {a.title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </aside>
      </Container>
    </>
  );
}
