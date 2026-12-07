// src/app/(public)/industries/[slug]/page.tsx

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
import { Container } from "@/components/layout/container";
import { resolveStory } from "@/config/menu-features";
import { industriesMenu } from "@/config/menus/industries-menu";
import { solutionsMenu } from "@/config/menus/solutions-menu";
import { industryCopy } from "@/content/industries";
import { getService, serviceHref } from "@/content/services";
import { solutionCopy } from "@/content/solutions";
import { getLivePosts } from "@/lib/content/posts";

type Props = { params: Promise<{ slug: string }> };

const findIndustry = (slug: string) =>
  industriesMenu.groups.find((g) => g.slug === slug);

export function generateStaticParams() {
  return industriesMenu.groups.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const industry = findIndustry((await params).slug);
  if (!industry) return { title: "Not found" };
  return {
    title: `${industry.name}: instruments and services`,
    description: industryCopy[industry.slug]?.summary,
    alternates: { canonical: industry.href },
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

async function IndustryView({ params }: Props) {
  const industry = findIndustry((await params).slug);
  if (!industry) notFound();
  const copy = industryCopy[industry.slug];
  const Icon = industry.icon;
  const serviceCards = (copy?.services ?? []).flatMap((slug) => {
    const s = getService(slug);
    return s ? [s] : [];
  });
  const areas = solutionsMenu.groups.filter((g) =>
    industry.chips?.links.some((l) => l.href === g.href),
  );
  const story = resolveStory(industry.featured.story, await getLivePosts());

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
        description={copy?.summary}
      />

      <Container className="grid gap-10 py-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-14 lg:py-14">
        <div className="min-w-0 space-y-12">
          {copy ? (
            <div className="max-w-3xl space-y-4 text-[17px] leading-relaxed text-pretty text-foreground/85">
              {copy.intro.map((p) => (
                <p key={p.slice(0, 40)}>{p}</p>
              ))}
            </div>
          ) : null}

          {copy?.needs.length ? (
            <Section id="needs" title="Where we help">
              <ul className="grid gap-4 sm:grid-cols-2">
                {copy.needs.map((n) => (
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

          {industry.items.length ? (
            <Section id="instruments" title="Instruments for this industry">
              <PillLinks links={industry.items} />
            </Section>
          ) : null}

          {serviceCards.length ? (
            <Section id="services" title="Services">
              <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {serviceCards.map((s) => (
                  <li key={s.slug}>
                    <LinkCard
                      href={serviceHref(s.slug)}
                      icon={s.icon}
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
