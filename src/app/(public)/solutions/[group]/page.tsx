// src/app/(public)/solutions/[group]/page.tsx
// One solution area, written in the back office (/admin/solutions). Static; refreshed when
// the solution (or the article its Guide card points at) is saved.

import { Check, Wrench } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CatalogHero, HeroIconBadge } from "@/components/catalog/catalog-hero";
import { ContentSkeleton } from "@/components/content/content-skeleton";
import {
  CheckList,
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
  categoryChips,
  serviceAnchor,
  solutionHref,
  solutionIcon,
} from "@/config/menus/solutions-menu";
import { getCatalogMenu } from "@/lib/catalog/menu";
import { getLivePosts } from "@/lib/content/posts";
import { isEmptyDoc } from "@/lib/content/rich-text";
import { getPublishedServices, serviceHref } from "@/lib/content/services";
import {
  getPublishedSolution,
  getPublishedSolutions,
} from "@/lib/content/solutions";
import { cloudinaryLoader, isCloudinaryUrl } from "@/lib/images/cloudinary-url";
import { openGraph } from "@/lib/seo";

type Props = { params: Promise<{ group: string }> };

export async function generateStaticParams() {
  const areas = await getPublishedSolutions();
  // At least one entry is required; an unknown slug renders the not-found page
  return areas.length
    ? areas.map((a) => ({ group: a.slug }))
    : [{ group: "coming-soon" }];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const area = await getPublishedSolution((await params).group);
  if (!area) return { title: "Not found", robots: { index: false } };
  return {
    title: area.name,
    description: area.summary,
    alternates: { canonical: solutionHref(area.slug) },
    openGraph: openGraph({
      title: area.name,
      description: area.summary,
      ...(area.coverImage ? { images: [area.coverImage] } : {}),
    }),
  };
}

export default function SolutionGroupPage({ params }: Props) {
  // params are awaited inside <Suspense> so client navigations get an instant shell
  return (
    <Suspense fallback={<ContentSkeleton />}>
      <SolutionGroupView params={params} />
    </Suspense>
  );
}

const coverUrl = (url: string) =>
  isCloudinaryUrl(url)
    ? cloudinaryLoader({ src: url, width: 1600, quality: undefined })
    : url;

async function SolutionGroupView({ params }: Props) {
  const area = await getPublishedSolution((await params).group);
  if (!area) notFound();
  const [all, catalog, posts, services] = await Promise.all([
    getPublishedSolutions(),
    getCatalogMenu(),
    getLivePosts(),
    getPublishedServices(),
  ]);
  const service = services.find((s) => s.slug === area.coreService);
  const Icon = solutionIcon(area.icon);
  const story = resolveStory(area.story ?? fallbackFeatures.story, posts);
  const instruments = categoryChips(area.productCategories, catalog);
  const others = all.filter((a) => a.slug !== area.slug);

  return (
    <>
      <CatalogHero
        crumbs={[
          { label: "Solutions", href: "/solutions" },
          { label: area.name },
        ]}
        badge={
          <HeroIconBadge>
            <Icon />
          </HeroIconBadge>
        }
        eyebrow="Solution area"
        title={area.name}
        description={area.summary}
      />

      <Container className="grid gap-10 py-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-14 lg:py-14">
        <div className="min-w-0 space-y-12">
          {area.coverImage || !isEmptyDoc(area.intro) ? (
            <div className="max-w-3xl space-y-8">
              {area.coverImage ? (
                // biome-ignore lint/performance/noImgElement: Cloudinary URL sized above; next/image's loader can't cross to the client here
                <img
                  src={coverUrl(area.coverImage)}
                  alt=""
                  className="aspect-[16/9] w-full rounded-2xl border bg-muted/30 object-cover"
                />
              ) : null}
              {isEmptyDoc(area.intro) ? null : <RichText doc={area.intro} />}
            </div>
          ) : null}

          {area.services.length ? (
            <Section id="services-list" title="What we do">
              <ul className="grid gap-3 sm:grid-cols-2">
                {area.services.map((line) => (
                  <li
                    key={line}
                    id={serviceAnchor(line)}
                    className="flex scroll-mt-32 items-start gap-3 rounded-xl border bg-card p-4 target:border-primary target:bg-primary/5 target:ring-3 target:ring-primary/20"
                  >
                    <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                      <Check className="size-4" aria-hidden="true" />
                    </span>
                    <span className="pt-0.5 font-medium text-foreground">
                      {line}
                    </span>
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}

          {area.outcomes.length ? (
            <Section id="outcomes" title="What you receive">
              <CheckList items={area.outcomes} columns={2} />
            </Section>
          ) : null}

          {instruments.length ? (
            <Section id="instruments" title="Instruments we use">
              <p className="-mt-2 mb-4 text-muted-foreground">
                The same instruments are available to buy, with calibration.
              </p>
              <PillLinks links={instruments} />
            </Section>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            {service ? (
              <LinkCard
                href={serviceHref(service.slug)}
                icon={iconByName(service.icon, Wrench)}
                eyebrow="Core service"
                title={service.title}
                text={service.summary}
              />
            ) : null}
            <LinkCard
              href={story.href}
              eyebrow={story.kind}
              title={story.title}
              text={story.description}
            />
          </div>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-[calc(var(--header-h)+1.5rem)] lg:self-start">
          <ContactCard
            title="Request this service"
            text="Tell us the site, the equipment and when you need it. We reply with a scope and a quotation."
            action={{
              label: "Request a quotation",
              href: `/request-quote?service=${area.slug}`,
            }}
            whatsappMessage={`Hello SIRC, I'd like to discuss ${area.name.toLowerCase()}.`}
          />
          {others.length ? (
            <nav
              aria-label="Other solution areas"
              className="rounded-2xl border p-5"
            >
              <h2 className="text-sm font-semibold">Other solution areas</h2>
              <ul className="mt-3 space-y-1.5 text-sm">
                {others.map((a) => (
                  <li key={a.slug}>
                    <Link
                      href={solutionHref(a.slug)}
                      prefetch={false}
                      className="text-muted-foreground hover:text-primary"
                    >
                      {a.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
        </aside>
      </Container>
    </>
  );
}
