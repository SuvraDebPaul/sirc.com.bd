// src/app/(public)/solutions/[group]/page.tsx
// One solution area, written in the back office (/admin/solutions). Static; refreshed when
// the solution (or the article its Guide card points at) is saved.

import { Check } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CatalogHero, HeroIconBadge } from "@/components/catalog/catalog-hero";
import { SectionHeading } from "@/components/catalog/section-heading";
import { ContentSkeleton } from "@/components/content/content-skeleton";
import { InstrumentShelf } from "@/components/content/instrument-shelf";
import {
  CheckList,
  ContactCard,
  Faqs,
  LinkCard,
  Section,
} from "@/components/content/parts";
import { RichText } from "@/components/content/rich-text";
import { Container } from "@/components/layout/container";
import { FaqFromText, ServiceJsonLd } from "@/components/seo/json-ld";
import { fallbackFeatures, resolveStory } from "@/config/menu-features";
import {
  categoryChips,
  serviceAnchor,
  solutionHref,
  solutionIcon,
} from "@/config/menus/solutions-menu";
import { getInstrumentsFor } from "@/lib/catalog/data";
import { getCatalogMenu } from "@/lib/catalog/menu";
import { getLivePosts } from "@/lib/content/posts";
import {
  isEmptyDoc,
  linkedProducts,
  type RichDoc,
  splitQuestions,
} from "@/lib/content/rich-text";
import { getPublishedServices, serviceHref } from "@/lib/content/services";
import {
  getPublishedSolution,
  getPublishedSolutions,
} from "@/lib/content/solutions";
import { cloudinaryLoader, isCloudinaryUrl } from "@/lib/images/cloudinary-url";
import { openGraph, pageTitle } from "@/lib/seo";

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
    title: pageTitle(`${area.name} in Bangladesh`),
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
  const [all, catalog, posts, services, products] = await Promise.all([
    getPublishedSolutions(),
    getCatalogMenu(),
    getLivePosts(),
    getPublishedServices(),
    getInstrumentsFor(linkedProducts(area.intro), area.productCategories),
  ]);
  const service = services.find((s) => s.slug === area.coreService);
  const Icon = solutionIcon(area.icon);
  const story = resolveStory(area.story ?? fallbackFeatures.story, posts);
  const instruments = categoryChips(area.productCategories, catalog);
  const others = all.filter((a) => a.slug !== area.slug);
  // The opening lines come before "What we do", the rest of the text after it
  const { body, questions } = splitQuestions(area.intro);
  const firstHeading = body.content.findIndex((n) => n.type === "heading");
  const cut = firstHeading < 0 ? body.content.length : firstHeading;
  const lead: RichDoc = { type: "doc", content: body.content.slice(0, cut) };
  const rest: RichDoc = { type: "doc", content: body.content.slice(cut) };
  // Next areas in menu order, wrapping round, to fill the row beside the service and guide
  const at = all.findIndex((a) => a.slug === area.slug);
  const next = [...all.slice(at + 1), ...all.slice(0, at)].slice(
    0,
    service ? 2 : 3,
  );

  return (
    <>
      <ServiceJsonLd
        name={area.name}
        description={area.summary}
        path={solutionHref(area.slug)}
        image={area.coverImage}
        offers={area.services}
      />
      <FaqFromText doc={area.intro} />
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
          {area.coverImage ? (
            // biome-ignore lint/performance/noImgElement: Cloudinary URL sized above; next/image's loader can't cross to the client here
            <img
              src={coverUrl(area.coverImage)}
              alt={`Instruments used for ${area.name.toLowerCase()}`}
              width={1600}
              height={900}
              className="aspect-[16/9] w-full rounded-2xl border bg-muted/30 object-cover sm:aspect-[2/1]"
            />
          ) : null}
          {isEmptyDoc(lead) ? null : (
            <div className="max-w-3xl">
              <RichText doc={lead} />
            </div>
          )}

          {area.jobs.length ? (
            <Section id="services-list" title="What we do">
              <ul className="grid gap-3 sm:grid-cols-2">
                {area.jobs.map((job) => (
                  <li
                    key={job.name}
                    id={serviceAnchor(job.name)}
                    className="flex scroll-mt-32 items-start gap-3 rounded-xl border bg-card p-4 target:border-primary target:bg-primary/5 target:ring-3 target:ring-primary/20"
                  >
                    <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                      <Check className="size-4" aria-hidden="true" />
                    </span>
                    <div className="pt-0.5">
                      <h3 className="font-medium text-foreground">
                        {job.name}
                      </h3>
                      {job.text ? (
                        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                          {job.text}
                        </p>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}

          {isEmptyDoc(rest) ? null : (
            <div className="max-w-3xl">
              <RichText doc={rest} />
            </div>
          )}

          {area.outcomes.length ? (
            <Section
              id="outcomes"
              title="What you receive"
              className="rounded-2xl border bg-muted/30 p-6 sm:p-8"
            >
              <CheckList items={area.outcomes} columns={2} />
            </Section>
          ) : null}

          {questions.length ? (
            <Section id="questions" title="Common questions">
              <Faqs
                faqs={questions.map((q) => ({
                  question: q.question,
                  answer: <RichText doc={q.answer} compact />,
                }))}
              />
            </Section>
          ) : null}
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

      <InstrumentShelf products={products} categories={instruments} />

      <Container
        as="section"
        aria-labelledby="related"
        className="py-12 lg:py-16"
      >
        <SectionHeading
          id="related"
          eyebrow="Go further"
          title="Related services and reading"
          action={{ label: "All solutions", href: "/solutions" }}
        />
        <ul className="mt-7 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {service ? (
            <li>
              <LinkCard
                href={serviceHref(service.slug)}
                cover={service.coverImage}
                eyebrow="Core service"
                title={service.title}
                text={service.summary}
              />
            </li>
          ) : null}
          <li>
            <LinkCard
              href={story.href}
              cover={story.image}
              eyebrow={story.kind}
              title={story.title}
              text={story.description}
            />
          </li>
          {next.map((a) => (
            <li key={a.slug}>
              <LinkCard
                href={solutionHref(a.slug)}
                cover={a.coverImage}
                eyebrow="Solution area"
                title={a.name}
                text={a.summary}
              />
            </li>
          ))}
        </ul>
      </Container>
    </>
  );
}
