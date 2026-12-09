// src/app/(public)/industries/[slug]/page.tsx
// One industry, written in the back office (/admin/industries). Static; refreshed when the
// industry (or a solution, service or article it links to) is saved.

import { Wrench } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CatalogHero, HeroIconBadge } from "@/components/catalog/catalog-hero";
import { ContentSkeleton } from "@/components/content/content-skeleton";
import {
  ContactCard,
  LinkCard,
  PillLinks,
  Section,
} from "@/components/content/parts";
import { RichText } from "@/components/content/rich-text";
import { Container } from "@/components/layout/container";
import { iconByName } from "@/config/category-icons";
import { fallbackFeatures, resolveStory } from "@/config/menu-features";
import {
  industryHref,
  industryIcon,
  productRefLinks,
} from "@/config/menus/industries-menu";
import { solutionHref, solutionIcon } from "@/config/menus/solutions-menu";
import { getCatalogMenu } from "@/lib/catalog/menu";
import {
  getPublishedIndustries,
  getPublishedIndustry,
} from "@/lib/content/industries";
import { getLivePosts } from "@/lib/content/posts";
import { isEmptyDoc } from "@/lib/content/rich-text";
import { getPublishedServices, serviceHref } from "@/lib/content/services";
import { getPublishedSolutions } from "@/lib/content/solutions";
import { cloudinaryLoader, isCloudinaryUrl } from "@/lib/images/cloudinary-url";
import { openGraph } from "@/lib/seo";

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  const industries = await getPublishedIndustries();
  // At least one entry is required; an unknown slug renders the not-found page
  return industries.length
    ? industries.map((i) => ({ slug: i.slug }))
    : [{ slug: "coming-soon" }];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const industry = await getPublishedIndustry((await params).slug);
  if (!industry) return { title: "Not found", robots: { index: false } };
  return {
    title: `${industry.name}: instruments and services`,
    description: industry.summary,
    alternates: { canonical: industryHref(industry.slug) },
    openGraph: openGraph({
      title: industry.name,
      description: industry.summary,
      ...(industry.coverImage ? { images: [industry.coverImage] } : {}),
    }),
  };
}

export default function IndustryPage({ params }: Props) {
  // params are awaited inside <Suspense> so client navigations get an instant shell
  return (
    <Suspense fallback={<ContentSkeleton />}>
      <IndustryView params={params} />
    </Suspense>
  );
}

/** Orders `items` like `slugs`, skipping slugs that aren't there. */
const pick = <T extends { slug: string }>(slugs: string[], items: T[]) =>
  slugs.flatMap((slug) => {
    const item = items.find((x) => x.slug === slug);
    return item ? [item] : [];
  });

const coverUrl = (url: string) =>
  isCloudinaryUrl(url)
    ? cloudinaryLoader({ src: url, width: 1600, quality: undefined })
    : url;

async function IndustryView({ params }: Props) {
  const industry = await getPublishedIndustry((await params).slug);
  if (!industry) notFound();
  const [catalog, solutions, services, posts] = await Promise.all([
    getCatalogMenu(),
    getPublishedSolutions(),
    getPublishedServices(),
    getLivePosts(),
  ]);
  const Icon = industryIcon(industry.icon);
  const instruments = productRefLinks(industry.products, catalog);
  const serviceCards = pick(industry.services, services);
  const areas = pick(industry.solutions, solutions);
  const story = resolveStory(industry.story ?? fallbackFeatures.story, posts);

  return (
    <>
      <CatalogHero
        crumbs={[
          { label: "Industries", href: "/industries" },
          { label: industry.name },
        ]}
        badge={
          <HeroIconBadge>
            <Icon />
          </HeroIconBadge>
        }
        eyebrow="Industry"
        title={industry.name}
        description={industry.summary}
      />

      <Container className="grid gap-10 py-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-14 lg:py-14">
        <div className="min-w-0 space-y-12">
          {industry.coverImage || !isEmptyDoc(industry.intro) ? (
            <div className="max-w-3xl space-y-8">
              {industry.coverImage ? (
                // biome-ignore lint/performance/noImgElement: Cloudinary URL sized above; next/image's loader can't cross to the client here
                <img
                  src={coverUrl(industry.coverImage)}
                  alt=""
                  className="aspect-[16/9] w-full rounded-2xl border bg-muted/30 object-cover"
                />
              ) : null}
              {isEmptyDoc(industry.intro) ? null : (
                <RichText doc={industry.intro} />
              )}
            </div>
          ) : null}

          {industry.needs.length ? (
            <Section id="needs" title="Where we help">
              <ul className="grid gap-4 sm:grid-cols-2">
                {industry.needs.map((n) => (
                  <li key={n.title} className="rounded-2xl border bg-card p-5">
                    <h3 className="font-semibold text-foreground">{n.title}</h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                      {n.body}
                    </p>
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}

          {instruments.length ? (
            <Section id="instruments" title="Instruments for this industry">
              <PillLinks links={instruments} />
            </Section>
          ) : null}

          {serviceCards.length ? (
            <Section id="services" title="Services">
              <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {serviceCards.map((s) => (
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
            </Section>
          ) : null}

          {areas.length ? (
            <Section id="solutions" title="Related solution areas">
              <ul className="grid gap-4 sm:grid-cols-2">
                {areas.map((a) => (
                  <li key={a.slug}>
                    <LinkCard
                      href={solutionHref(a.slug)}
                      icon={solutionIcon(a.icon)}
                      title={a.name}
                      text={a.summary}
                    />
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-[calc(var(--header-h)+1.5rem)] lg:self-start">
          <ContactCard
            text={`Tell us what your ${industry.name.toLowerCase()} site needs and an engineer will suggest instruments and services.`}
            action={{
              label: "Contact us",
              href: `/contact?industry=${industry.slug}`,
            }}
            whatsappMessage={`Hello SIRC, I work in ${industry.name.toLowerCase()} and need advice.`}
          />
          <Link
            href={story.href}
            prefetch={false}
            className="block rounded-2xl border p-5 transition-colors hover:border-primary/40"
          >
            <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">
              {story.kind}
            </p>
            <p className="mt-1 font-semibold">{story.title}</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {story.description}
            </p>
          </Link>
        </aside>
      </Container>
    </>
  );
}
