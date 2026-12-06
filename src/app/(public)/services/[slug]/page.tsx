// src/app/(public)/services/[slug]/page.tsx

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
import { Container } from "@/components/layout/container";
import { productChips } from "@/config/menus/helpers";
import { solutionsMenu } from "@/config/menus/solutions-menu";
import { getService, serviceHref, services } from "@/content/services";
import { solutionCopy } from "@/content/solutions";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return services.map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const service = getService((await params).slug);
  if (!service) return { title: "Not found" };
  return {
    title: service.title,
    description: service.summary,
    alternates: { canonical: serviceHref(service.slug) },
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

async function ServiceView({ params }: Props) {
  const service = getService((await params).slug);
  if (!service) notFound();
  const Icon = service.icon;
  const areas = solutionsMenu.groups.filter((g) =>
    service.solutions.includes(g.slug),
  );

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
          <div className="max-w-3xl space-y-4 text-[17px] leading-relaxed text-pretty text-foreground/85">
            {service.overview.slice(1).map((p) => (
              <p key={p.slice(0, 40)}>{p}</p>
            ))}
          </div>

          <div className="grid gap-8 md:grid-cols-2">
            <Section id="scope" title="Scope">
              <CheckList items={service.scope} />
            </Section>
            <Section id="deliverables" title="What you receive">
              <CheckList items={service.deliverables} />
            </Section>
          </div>

          <Section id="process" title="How it works">
            <Steps steps={service.process} />
          </Section>

          <Section id="instruments" title="Instruments we use">
            <PillLinks links={productChips(service.products)} />
          </Section>

          {areas.length ? (
            <Section id="areas" title="Related solution areas">
              <ul className="grid gap-4 sm:grid-cols-2">
                {areas.map((g) => (
                  <li key={g.slug}>
                    <LinkCard
                      href={g.href}
                      icon={g.icon}
                      title={g.name}
                      text={solutionCopy[g.slug]?.summary}
                    />
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}

          <Section id="faq" title="Questions">
            <Faqs faqs={service.faqs} />
          </Section>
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
          <FaqJsonLd faqs={service.faqs} />
        </aside>
      </Container>
    </>
  );
}

/** FAQ structured data, so answers can appear in search results. */
function FaqJsonLd({ faqs }: { faqs: { question: string; answer: string }[] }) {
  const data = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: { "@type": "Answer", text: f.answer },
    })),
  };
  return (
    <script
      type="application/ld+json"
      // biome-ignore lint/security/noDangerouslySetInnerHtml: JSON-LD must be inline; "<" is escaped
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, "\\u003c"),
      }}
    />
  );
}
