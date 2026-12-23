// src/app/(public)/services/[slug]/page.tsx
// One core service, written in the back office (/admin/services). Static; refreshed when the
// service is saved.

import { Wrench } from "lucide-react";
import type { Metadata } from "next";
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
  Steps,
} from "@/components/content/parts";
import { RichText } from "@/components/content/rich-text";
import { Container } from "@/components/layout/container";
import { JsonLd, ServiceJsonLd } from "@/components/seo/json-ld";
import { iconByName } from "@/config/category-icons";
import { fallbackFeatures, resolveStory } from "@/config/menu-features";
import { categoryChips, solutionHref } from "@/config/menus/solutions-menu";
import { getInstrumentsFor } from "@/lib/catalog/data";
import { getCatalogMenu } from "@/lib/catalog/menu";
import { getLivePosts } from "@/lib/content/posts";
import { isEmptyDoc, linkedProducts } from "@/lib/content/rich-text";
import {
  getPublishedService,
  getPublishedServices,
  serviceHref,
} from "@/lib/content/services";
import { getPublishedSolutions } from "@/lib/content/solutions";
import { cloudinaryLoader, isCloudinaryUrl } from "@/lib/images/cloudinary-url";
import { openGraph, pageTitle } from "@/lib/seo";

type Props = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  const services = await getPublishedServices();
  // At least one entry is required; an unknown slug renders the not-found page
  return services.length
    ? services.map((s) => ({ slug: s.slug }))
    : [{ slug: "coming-soon" }];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const service = await getPublishedService((await params).slug);
  if (!service) return { title: "Not found", robots: { index: false } };
  return {
    title: pageTitle(`${service.title} in Bangladesh`),
    description: service.summary,
    alternates: { canonical: serviceHref(service.slug) },
    openGraph: openGraph({
      title: service.title,
      description: service.summary,
      ...(service.coverImage ? { images: [service.coverImage] } : {}),
    }),
  };
}

export default function ServicePage({ params }: Props) {
  // params are awaited inside <Suspense> so client navigations get an instant shell
  return (
    <Suspense fallback={<ContentSkeleton />}>
      <ServiceView params={params} />
    </Suspense>
  );
}

const coverUrl = (url: string) =>
  isCloudinaryUrl(url)
    ? cloudinaryLoader({ src: url, width: 1600, quality: undefined })
    : url;

async function ServiceView({ params }: Props) {
  const service = await getPublishedService((await params).slug);
  if (!service) notFound();
  const Icon = iconByName(service.icon, Wrench);
  const [catalog, live, posts, products] = await Promise.all([
    getCatalogMenu(),
    getPublishedSolutions(),
    getLivePosts(),
    getInstrumentsFor(
      linkedProducts(service.overview),
      service.productCategories,
    ),
  ]);
  const instruments = categoryChips(service.productCategories, catalog);
  const areas = service.solutions.flatMap((slug) => {
    const area = live.find((a) => a.slug === slug);
    return area ? [area] : [];
  });
  // The guides of the related areas, each shown once
  const guides = areas
    .map((a) => resolveStory(a.story ?? fallbackFeatures.story, posts))
    .filter((g, i, list) => list.findIndex((x) => x.href === g.href) === i);

  return (
    <>
      <ServiceJsonLd
        name={service.title}
        description={service.summary}
        path={serviceHref(service.slug)}
        image={service.coverImage}
        offers={service.scope}
      />
      <CatalogHero
        crumbs={[
          { label: "Solutions", href: "/solutions" },
          { label: service.title },
        ]}
        badge={
          <HeroIconBadge>
            <Icon />
          </HeroIconBadge>
        }
        eyebrow="Core service"
        title={service.title}
        description={service.summary}
      />

      <Container className="grid gap-10 py-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-14 lg:py-14">
        <div className="min-w-0 space-y-12">
          {service.coverImage ? (
            // biome-ignore lint/performance/noImgElement: Cloudinary URL sized above; next/image's loader can't cross to the client here
            <img
              src={coverUrl(service.coverImage)}
              alt={`Instruments used for our ${service.title} service`}
              width={1600}
              height={900}
              className="aspect-[16/9] w-full rounded-2xl border bg-muted/30 object-cover sm:aspect-[2/1]"
            />
          ) : null}
          {isEmptyDoc(service.overview) ? null : (
            <div className="max-w-3xl">
              <RichText doc={service.overview} />
            </div>
          )}

          {service.scope.length || service.deliverables.length ? (
            <div className="grid gap-8 rounded-2xl border bg-muted/30 p-6 sm:p-8 md:grid-cols-2">
              {service.scope.length ? (
                <Section id="scope" title="Scope">
                  <CheckList items={service.scope} />
                </Section>
              ) : null}
              {service.deliverables.length ? (
                <Section id="deliverables" title="What you receive">
                  <CheckList items={service.deliverables} />
                </Section>
              ) : null}
            </div>
          ) : null}

          {service.process.length ? (
            <Section id="process" title="How it works">
              <Steps steps={service.process} />
            </Section>
          ) : null}

          {service.faqs.length ? (
            <Section id="faq" title="Questions">
              <Faqs faqs={service.faqs} />
            </Section>
          ) : null}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-[calc(var(--header-h)+1.5rem)] lg:self-start">
          <ContactCard
            title={`Book ${service.title.toLowerCase().replace(/ \(.*\)$/, "")}`}
            text="Send a list of instruments or a description of the site. We confirm scope, timing and price before anything moves."
            action={{
              label: "Request a quotation",
              href: `/request-quote?service=${service.slug}`,
            }}
            whatsappMessage={`Hello SIRC, I'd like to book: ${service.title}.`}
          />
          {service.faqs.length ? <FaqJsonLd faqs={service.faqs} /> : null}
        </aside>
      </Container>

      <InstrumentShelf products={products} categories={instruments} />

      {areas.length ? (
        <Container
          as="section"
          aria-labelledby="related"
          className="py-12 lg:py-16"
        >
          <SectionHeading
            id="related"
            eyebrow="Go further"
            title="Related solutions and reading"
            action={{ label: "All solutions", href: "/solutions" }}
          />
          <ul className="mt-7 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {areas.map((a) => (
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
            {guides.map((g) => (
              <li key={g.href}>
                <LinkCard
                  href={g.href}
                  cover={g.image}
                  eyebrow={g.kind}
                  title={g.title}
                  text={g.description}
                />
              </li>
            ))}
          </ul>
        </Container>
      ) : null}
    </>
  );
}

/** FAQ structured data, so answers can appear in search results. */
function FaqJsonLd({ faqs }: { faqs: { question: string; answer: string }[] }) {
  return (
    <JsonLd
      data={{
        "@type": "FAQPage",
        mainEntity: faqs.map((f) => ({
          "@type": "Question",
          name: f.question,
          acceptedAnswer: { "@type": "Answer", text: f.answer },
        })),
      }}
    />
  );
}
