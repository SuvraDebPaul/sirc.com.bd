// src/app/(public)/solutions/[group]/page.tsx

import { Check } from "lucide-react";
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
import { Container } from "@/components/layout/container";
import { resolveStory } from "@/config/menu-features";
import { solutionsMenu } from "@/config/menus/solutions-menu";
import { getService, serviceHref } from "@/content/services";
import { solutionCopy } from "@/content/solutions";
import { getLivePosts } from "@/lib/content/posts";

type Props = { params: Promise<{ group: string }> };

const findGroup = (slug: string) =>
  solutionsMenu.groups.find((g) => g.slug === slug);

export function generateStaticParams() {
  return solutionsMenu.groups.map((g) => ({ group: g.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const group = findGroup((await params).group);
  if (!group) return { title: "Not found" };
  return {
    title: group.name,
    description: solutionCopy[group.slug]?.summary,
    alternates: { canonical: group.href },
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

async function SolutionGroupView({ params }: Props) {
  const group = findGroup((await params).group);
  if (!group) notFound();
  const copy = solutionCopy[group.slug];
  const service = copy?.service ? getService(copy.service) : undefined;
  const Icon = group.icon;
  const story = resolveStory(group.featured.story, await getLivePosts());
  const others = solutionsMenu.groups.filter((g) => g.slug !== group.slug);

  return (
    <>
      <CatalogHero
        crumbs={[
          { label: "Solutions", href: "/solutions" },
          { label: group.name },
        ]}
        badge={
          <HeroIconBadge>
            <Icon />
          </HeroIconBadge>
        }
        eyebrow="Solution area"
        title={group.name}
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

          <Section id="services-list" title="What we do">
            <ul className="grid gap-3 sm:grid-cols-2">
              {group.items.map((item) => {
                const anchor = item.href.split("#")[1];
                return (
                  <li
                    key={item.href}
                    id={anchor}
                    className="flex scroll-mt-32 items-start gap-3 rounded-xl border bg-card p-4 target:border-primary target:bg-primary/5 target:ring-3 target:ring-primary/20"
                  >
                    <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                      <Check className="size-4" aria-hidden="true" />
                    </span>
                    <span className="pt-0.5 font-medium text-foreground">
                      {item.label}
                    </span>
                  </li>
                );
              })}
            </ul>
          </Section>

          {copy?.outcomes.length ? (
            <Section id="outcomes" title="What you receive">
              <CheckList items={copy.outcomes} columns={2} />
            </Section>
          ) : null}

          {group.chips?.links.length ? (
            <Section id="instruments" title="Instruments we use">
              <p className="-mt-2 mb-4 text-muted-foreground">
                The same instruments are available to buy, with calibration.
              </p>
              <PillLinks links={group.chips.links} />
            </Section>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            {service ? (
              <LinkCard
                href={serviceHref(service.slug)}
                icon={service.icon}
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
              href: `/request-quote?service=${group.slug}`,
            }}
            whatsappMessage={`Hello SIRC, I'd like to discuss ${group.name.toLowerCase()}.`}
          />
          <nav
            aria-label="Other solution areas"
            className="rounded-2xl border p-5"
          >
            <h2 className="text-sm font-semibold">Other solution areas</h2>
            <ul className="mt-3 space-y-1.5 text-sm">
              {others.map((g) => (
                <li key={g.slug}>
                  <Link
                    href={g.href}
                    prefetch={false}
                    className="text-muted-foreground hover:text-primary"
                  >
                    {g.name}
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
