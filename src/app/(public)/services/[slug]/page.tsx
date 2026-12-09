// src/app/(public)/services/[slug]/page.tsx
// One core service, written in the back office (/admin/services). Static; refreshed when the
// service is saved.

import { Wrench } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CatalogHero, HeroIconBadge } from "@/components/catalog/catalog-hero";
import { ContentSkeleton } from "@/components/content/content-skeleton";
import {
  CheckList,
  ContactCard,
  Faqs,
  LinkCard,
  PillLinks,
  Section,
  Steps,
} from "@/components/content/parts";
import { RichText } from "@/components/content/rich-text";
import { Container } from "@/components/layout/container";
import { JsonLd } from "@/components/seo/json-ld";
import { iconByName } from "@/config/category-icons";
import {
  categoryChips,
  solutionHref,
  solutionIcon,
} from "@/config/menus/solutions-menu";
import { getCatalogMenu } from "@/lib/catalog/menu";
import { isEmptyDoc } from "@/lib/content/rich-text";
import {
  getPublishedService,
  getPublishedServices,
  serviceHref,
} from "@/lib/content/services";
import { getPublishedSolutions } from "@/lib/content/solutions";
import { cloudinaryLoader, isCloudinaryUrl } from "@/lib/images/cloudinary-url";
import { openGraph } from "@/lib/seo";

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
    title: service.title,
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
  const [catalog, live] = await Promise.all([
    getCatalogMenu(),
    getPublishedSolutions(),
  ]);
  const instruments = categoryChips(service.productCategories, catalog);
  const areas = service.solutions.flatMap((slug) => {
    const area = live.find((a) => a.slug === slug);
    return area ? [area] : [];
  });

  return (
    <>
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
          {service.coverImage || !isEmptyDoc(service.overview) ? (
            <div className="max-w-3xl space-y-8">
              {service.coverImage ? (
                // biome-ignore lint/performance/noImgElement: Cloudinary URL sized above; next/image's loader can't cross to the client here
                <img
                  src={coverUrl(service.coverImage)}
                  alt=""
                  className="aspect-[16/9] w-full rounded-2xl border bg-muted/30 object-cover"
                />
              ) : null}
              {isEmptyDoc(service.overview) ? null : (
                <RichText doc={service.overview} />
              )}
            </div>
          ) : null}

          {service.scope.length || service.deliverables.length ? (
            <div className="grid gap-8 md:grid-cols-2">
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

          {instruments.length ? (
            <Section id="instruments" title="Instruments we use">
              <PillLinks links={instruments} />
            </Section>
          ) : null}

          {areas.length ? (
            <Section id="areas" title="Related solution areas">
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
