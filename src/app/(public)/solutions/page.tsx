// src/app/(public)/solutions/page.tsx
// Overview: core services (how we work), solution areas (what we test), a finder that starts
// from the problem, how a job runs, and the guides that go with it.

import { ArrowRight, MessageCircleQuestion } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs } from "@/components/catalog/breadcrumbs";
import { HeroBackdrop } from "@/components/catalog/catalog-hero";
import { SectionHeading } from "@/components/catalog/section-heading";
import { ServiceCards } from "@/components/content/card-lists";
import { CheckList } from "@/components/content/parts";
import { PostCard } from "@/components/content/post-card";
import { PostCover } from "@/components/content/post-cover";
import { Container } from "@/components/layout/container";
import { ListJsonLd } from "@/components/seo/json-ld";
import { Button } from "@/components/ui/button";
import { solutionIcon } from "@/config/category-icons";
import {
  type SolutionSummary,
  solutionHref,
} from "@/config/menus/solutions-menu";
import { getPublishedPosts } from "@/lib/content/posts";
import {
  getPublishedServices,
  type ServiceSummary,
  serviceHref,
} from "@/lib/content/services";
import { getPublishedSolutions } from "@/lib/content/solutions";
import { thumbUrl } from "@/lib/images/cloudinary-url";
import { openGraph } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Testing, calibration & inspection services",
  description:
    "Calibration, electrical testing, thermography, energy audits and inspection services across Bangladesh, from SIRC Engineering.",
  alternates: { canonical: "/solutions" },
  openGraph: openGraph({ url: "/solutions" }),
};

/** Start from the problem. A line is left out when its page isn't published. */
const NEEDS: { need: string; answer: string; slug: string }[] = [
  {
    need: "An underground cable has failed",
    answer: "Pre-location, route tracing and pinpointing before you dig",
    slug: "cable-testing",
  },
  {
    need: "An auditor asked for calibration certificates",
    answer: "Calibration with as-found and as-left values",
    slug: "calibration",
  },
  {
    need: "The electricity bill keeps rising",
    answer: "A week of logged data, then savings ranked by payback",
    slug: "energy-audit",
  },
  {
    need: "The same machine keeps breaking down",
    answer: "Vibration, temperature and oil readings on a schedule",
    slug: "condition-monitoring",
  },
  {
    need: "A new substation or panel must be energised",
    answer: "Testing and commissioning records for handover",
    slug: "electrical-testing",
  },
  {
    need: "We want to add a floor to an old building",
    answer: "Concrete strength and rebar checks without breaking it open",
    slug: "civil-ndt",
  },
  {
    need: "The network is slow and nobody knows why",
    answer: "Every link tested against its cable category",
    slug: "network-analysis",
  },
  {
    need: "Electronics burn out after every storm",
    answer: "Earth, bonding and surge protection checked",
    slug: "lightning-protection",
  },
];

const JOB_STEPS = [
  {
    title: "Tell us the job",
    body: "The site, the equipment, and what the report or certificate is for. Photos and old reports help.",
  },
  {
    title: "Scope and price",
    body: "We agree the tests, the standard and the limits, and send a written quotation before anything moves.",
  },
  {
    title: "The work",
    body: "On your site or in our lab, planned around your shutdown. Anything unsafe is reported the same day.",
  },
  {
    title: "The report",
    body: "Each reading next to its limit, defects ranked by urgency, and a re-test after repairs if you need one.",
  },
];

export default async function SolutionsPage() {
  // Cached; refreshed when a solution area, service or article is saved in the back office
  const [areas, services, posts] = await Promise.all([
    getPublishedSolutions(),
    getPublishedServices(),
    getPublishedPosts(),
  ]);
  const needs = NEEDS.flatMap((n) => {
    const area = areas.find((a) => a.slug === n.slug);
    const service = services.find((s) => s.slug === n.slug);
    const page = area ?? service;
    if (!page) return [];
    const href = area ? solutionHref(n.slug) : serviceHref(n.slug);
    return [{ ...n, href, image: page.coverImage }];
  });
  // The guides the solution areas point to, in their order, each once
  const guides = [
    ...new Set(areas.flatMap((a) => (a.story ? [a.story.href] : []))),
  ]
    .flatMap((href) => posts.find((p) => `/blog/${p.slug}` === href) ?? [])
    .slice(0, 4);

  return (
    <>
      <ListJsonLd
        name="Testing, calibration and inspection services"
        path="/solutions"
        items={[
          ...services.map((s) => ({
            name: s.title,
            href: serviceHref(s.slug),
          })),
          ...areas.map((a) => ({ name: a.name, href: solutionHref(a.slug) })),
        ]}
      />
      <section className="relative isolate overflow-hidden border-b bg-muted/40">
        <HeroBackdrop />
        <Container className="py-7 lg:py-10">
          <Breadcrumbs items={[{ label: "Solutions" }]} />
          <div className="mt-6 grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-14">
            <div>
              <p className="text-xs font-semibold tracking-[0.18em] text-primary uppercase">
                Solutions & services
              </p>
              <h1 className="mt-2 font-heading text-3xl font-semibold tracking-tight text-balance text-foreground sm:text-4xl lg:text-5xl">
                Testing, calibration and inspection you can act on
              </h1>
              <p className="mt-4 max-w-xl leading-relaxed text-pretty text-muted-foreground sm:text-lg">
                Our engineers calibrate, test and inspect the instruments and
                installations you depend on, on your site or in our lab. You get
                the readings, the limits and what to do next.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Button
                  asChild
                  className="h-11 rounded-full px-6 shadow-md shadow-primary/20"
                >
                  <Link href="/request-quote" prefetch={false}>
                    Request a quotation
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  className="h-11 rounded-full px-6"
                >
                  <a href="#needs">Find the right service</a>
                </Button>
              </div>
            </div>
            {/* biome-ignore lint/performance/noImgElement: one small file, already sized and compressed */}
            <img
              src="/images/instruments-lineup.webp"
              alt="Cable fault locator, insulation tester, thermal camera, earth tester and energy logger"
              width={1240}
              height={739}
              fetchPriority="high"
              className="mx-auto h-auto w-full max-w-xl lg:max-w-none"
            />
          </div>
        </Container>
      </section>

      {services.length ? (
        <Container
          as="section"
          aria-labelledby="services"
          className="py-12 lg:py-16"
        >
          <SectionHeading
            id="services"
            eyebrow="How we work"
            title="Core services"
            text="The services behind every job, from a single certificate to a site-wide contract."
          />
          <div className="mt-8 space-y-5">
            <LeadService service={services[0]} />
            <ServiceCards
              services={services.slice(1)}
              className="xl:grid-cols-4"
            />
          </div>
        </Container>
      ) : null}

      <section aria-labelledby="areas" className="border-t bg-muted/30">
        <Container className="py-12 lg:py-16">
          <SectionHeading
            id="areas"
            eyebrow="What we test"
            title="Solution areas"
            text="Testing, inspection and monitoring grouped by the kind of plant or problem."
          />
          <ul className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {areas.map((a) => (
              <li key={a.slug}>
                <AreaCard area={a} />
              </li>
            ))}
            <li>
              <Link
                href="/contact"
                prefetch={false}
                className="group flex h-full flex-col justify-center rounded-2xl border border-dashed border-primary/40 bg-primary/5 p-6 transition-colors hover:border-primary sm:p-8"
              >
                <MessageCircleQuestion
                  className="size-9 text-primary"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <h3 className="mt-4 font-heading text-xl font-semibold text-foreground">
                  Something else?
                </h3>
                <p className="mt-2 leading-relaxed text-muted-foreground">
                  Describe the equipment and the problem. If it isn't work we
                  do, we'll say so.
                </p>
                <span className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary">
                  Ask an engineer
                  <ArrowRight
                    className="size-4 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
              </Link>
            </li>
          </ul>
        </Container>
      </section>

      {needs.length ? (
        <Container
          as="section"
          id="needs"
          aria-labelledby="needs-title"
          className="scroll-mt-24 py-12 lg:py-16"
        >
          <SectionHeading
            id="needs-title"
            eyebrow="Start from the problem"
            title="What has happened?"
            text="Pick the line closest to your situation."
          />
          <ul className="mt-8 grid gap-3 lg:grid-cols-2 lg:gap-4">
            {needs.map((n) => (
              <li key={n.need}>
                <Link
                  href={n.href}
                  prefetch={false}
                  className="group flex h-full items-center gap-4 rounded-2xl border bg-card p-3 pr-5 transition-[border-color,box-shadow] hover:border-primary/40 hover:shadow-md"
                >
                  {n.image ? (
                    // biome-ignore lint/performance/noImgElement: a small Cloudinary thumbnail
                    <img
                      src={thumbUrl(n.image, 128, 80)}
                      alt=""
                      width={128}
                      height={80}
                      loading="lazy"
                      decoding="async"
                      className="h-16 w-24 shrink-0 rounded-xl border bg-muted/30 object-cover sm:h-20 sm:w-32"
                    />
                  ) : null}
                  <span className="min-w-0 flex-1">
                    <span className="block font-heading leading-snug font-semibold text-foreground group-hover:text-primary">
                      {n.need}
                    </span>
                    <span className="mt-1 block text-sm leading-relaxed text-muted-foreground">
                      {n.answer}
                    </span>
                  </span>
                  <ArrowRight
                    className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
                    aria-hidden="true"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      ) : null}

      <section
        aria-labelledby="job"
        className="bg-primary text-primary-foreground"
      >
        <Container className="py-12 lg:py-16">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold tracking-[0.18em] text-primary-foreground/80 uppercase">
                From call to report
              </p>
              <h2
                id="job"
                className="mt-2 font-heading text-2xl font-semibold tracking-tight sm:text-3xl"
              >
                How a job runs
              </h2>
            </div>
            <Button
              asChild
              variant="secondary"
              className="h-11 rounded-full px-6"
            >
              <Link href="/request-quote" prefetch={false}>
                Start with step 1
              </Link>
            </Button>
          </div>
          <ol className="mt-8 grid gap-x-8 gap-y-7 sm:grid-cols-2 xl:grid-cols-4">
            {JOB_STEPS.map((s, i) => (
              <li key={s.title} className="border-t border-white/30 pt-4">
                <span className="font-heading text-3xl font-semibold text-primary-foreground/70 tabular-nums">
                  {i + 1}
                </span>
                <h3 className="mt-2 text-lg font-semibold">{s.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-primary-foreground/85">
                  {s.body}
                </p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      {guides.length ? (
        <Container
          as="section"
          aria-labelledby="guides"
          className="py-12 lg:py-16"
        >
          <SectionHeading
            id="guides"
            eyebrow="Guides"
            title="Read before you book"
            action={{ label: "All articles", href: "/blog" }}
          />
          <ul className="mt-7 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            {guides.map((p) => (
              <li key={p.slug}>
                <PostCard post={p} excerpt={false} />
              </li>
            ))}
          </ul>
        </Container>
      ) : null}
    </>
  );
}

/** The first service, across the full width: picture beside the text. */
function LeadService({ service }: { service: ServiceSummary }) {
  const Icon = solutionIcon(service.icon);
  return (
    <Link
      href={serviceHref(service.slug)}
      prefetch={false}
      className="group grid overflow-hidden rounded-2xl border bg-card transition-[border-color,box-shadow] hover:border-primary/40 hover:shadow-md lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"
    >
      <PostCover
        src={service.coverImage}
        className="lg:border-r lg:border-b-0 lg:[&_img]:h-full"
      />
      <div className="flex flex-col justify-center p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
            <Icon className="size-5" aria-hidden="true" />
          </span>
          <h3 className="font-heading text-2xl font-semibold tracking-tight text-foreground group-hover:text-primary">
            {service.title}
          </h3>
        </div>
        <span className="mt-4 text-base leading-relaxed text-muted-foreground">
          {service.summary}
        </span>
        {service.scope.length ? (
          <div className="mt-5">
            <CheckList items={service.scope} />
          </div>
        ) : null}
        <span className="mt-6 inline-flex items-center gap-1 text-sm font-semibold text-primary">
          Learn more
          <ArrowRight
            className="size-4 transition-transform group-hover:translate-x-0.5"
            aria-hidden="true"
          />
        </span>
      </div>
    </Link>
  );
}

const JOBS_SHOWN = 4;

/** A solution area with its picture and the first few jobs in it. */
function AreaCard({ area }: { area: SolutionSummary }) {
  const Icon = solutionIcon(area.icon);
  const more = area.services.length - JOBS_SHOWN;
  return (
    <Link
      href={solutionHref(area.slug)}
      prefetch={false}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border bg-card transition-[border-color,box-shadow] hover:border-primary/40 hover:shadow-md"
    >
      <PostCover src={area.coverImage} />
      <div className="flex flex-1 flex-col p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
            <Icon className="size-5" aria-hidden="true" />
          </span>
          <h3 className="font-heading text-lg leading-snug font-semibold text-foreground group-hover:text-primary">
            {area.name}
          </h3>
        </div>
        <span className="mt-3 text-sm leading-relaxed text-muted-foreground">
          {area.summary}
        </span>
        <span className="mt-4 flex flex-wrap gap-1.5">
          {area.services.slice(0, JOBS_SHOWN).map((job) => (
            <span
              key={job}
              className="rounded-full border bg-muted/40 px-2.5 py-1 text-xs text-foreground/80"
            >
              {job}
            </span>
          ))}
          {more > 0 ? (
            <span className="px-1.5 py-1 text-xs font-medium text-primary">
              +{more} more
            </span>
          ) : null}
        </span>
      </div>
    </Link>
  );
}
