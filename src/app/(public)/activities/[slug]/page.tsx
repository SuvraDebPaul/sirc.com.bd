// src/app/(public)/activities/[slug]/page.tsx
// One field activity, written in the back office (/admin/activities). Static; refreshed
// when it (or the service or solution it links to) is saved.
import { ArrowRight, HardHat } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CatalogHero, HeroIconBadge } from "@/components/catalog/catalog-hero";
import { SectionHeading } from "@/components/catalog/section-heading";
import { ContentSkeleton } from "@/components/content/content-skeleton";
import { InstrumentShelf } from "@/components/content/instrument-shelf";
import { ContactCard, LinkCard } from "@/components/content/parts";
import { RichText } from "@/components/content/rich-text";
import { Container } from "@/components/layout/container";
import { getInstrumentsFor } from "@/lib/catalog/data";
import {
  activityHref,
  getPublishedActivities,
  getPublishedActivity,
} from "@/lib/content/activities";
import { isEmptyDoc, linkedProducts } from "@/lib/content/rich-text";
import { getPublishedServices } from "@/lib/content/services";
import { getPublishedSolutions } from "@/lib/content/solutions";
import { cloudinaryLoader, isCloudinaryUrl } from "@/lib/images/cloudinary-url";
import { openGraph } from "@/lib/seo";

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  const activities = await getPublishedActivities();
  // At least one entry is required; an unknown slug renders the not-found page
  return activities.length
    ? activities.map((a) => ({ slug: a.slug }))
    : [{ slug: "coming-soon" }];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const activity = await getPublishedActivity((await params).slug);
  if (!activity) return { title: "Not found", robots: { index: false } };
  return {
    title: activity.title,
    description: activity.summary,
    alternates: { canonical: activityHref(activity.slug) },
    openGraph: openGraph({
      title: activity.title,
      description: activity.summary,
      ...(activity.coverImage ? { images: [activity.coverImage] } : {}),
    }),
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

const coverUrl = (url: string) =>
  isCloudinaryUrl(url)
    ? cloudinaryLoader({ src: url, width: 1600, quality: undefined })
    : url;

/** The service or solution area the activity links to, if it's published. */
async function relatedLink(href: string) {
  const [, kind, slug] = href.split("/");
  if (kind === "services") {
    const s = (await getPublishedServices()).find((x) => x.slug === slug);
    return s ? { href, label: s.title, categories: s.productCategories } : null;
  }
  if (kind === "solutions") {
    const s = (await getPublishedSolutions()).find((x) => x.slug === slug);
    return s ? { href, label: s.name, categories: s.productCategories } : null;
  }
  return null;
}

async function ActivityView({ params }: Props) {
  const activity = await getPublishedActivity((await params).slug);
  if (!activity) notFound();
  const [all, related] = await Promise.all([
    getPublishedActivities(),
    relatedLink(activity.relatedHref),
  ]);
  const products = await getInstrumentsFor(
    linkedProducts(activity.body),
    related?.categories ?? [],
  );
  const others = all.filter((a) => a.slug !== activity.slug);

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
        eyebrow={activity.kind || "Activity"}
        title={activity.title}
        description={activity.summary}
      />
      <Container className="grid gap-10 py-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-14 lg:py-14">
        <div className="min-w-0 max-w-3xl space-y-8">
          {activity.coverImage ? (
            // biome-ignore lint/performance/noImgElement: Cloudinary URL sized above; next/image's loader can't cross to the client here
            <img
              src={coverUrl(activity.coverImage)}
              alt=""
              className="aspect-[16/9] w-full rounded-2xl border bg-muted/30 object-cover"
            />
          ) : null}
          {isEmptyDoc(activity.body) ? null : <RichText doc={activity.body} />}
          {related ? (
            <Link
              href={related.href}
              className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline"
            >
              More about {related.label.toLowerCase()}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          ) : null}
        </div>
        <aside className="space-y-6 lg:sticky lg:top-[calc(var(--header-h)+1.5rem)] lg:self-start">
          <ContactCard
            title="Book this job"
            text="Tell us the site and the equipment, and we'll plan the work around your shutdown."
            action={{ label: "Request a quotation", href: "/request-quote" }}
            whatsappMessage={`Hello SIRC, I'd like to book ${activity.title.toLowerCase()}.`}
          />
        </aside>
      </Container>

      <InstrumentShelf products={products} />

      {others.length ? (
        <Container
          as="section"
          aria-labelledby="other-activities"
          className="py-12 lg:py-16"
        >
          <SectionHeading
            id="other-activities"
            eyebrow="More field work"
            title="Other activities"
            action={{ label: "All activities", href: "/activities" }}
          />
          <ul className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {others.slice(0, 3).map((a) => (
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
        </Container>
      ) : null}
    </>
  );
}
