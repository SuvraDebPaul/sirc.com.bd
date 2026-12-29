// src/components/home/home-sections.tsx
// The home page sections under the hero slider. All server components; data comes from
// the cached catalogue reads, so the page stays static.
import { ArrowRight, BadgeCheck } from "lucide-react";
import Link from "next/link";
import { ProductGrid } from "@/components/catalog/product-card";
import { SectionHeading } from "@/components/catalog/section-heading";
import {
  BrandWall,
  CategoryTile,
  IndustryTiles,
} from "@/components/catalog/showcase-tiles";
import { phoneRow, Spotlights } from "@/components/catalog/spotlights";
import { LinkCard } from "@/components/content/parts";
import { PostCard } from "@/components/content/post-card";
import { PostCover } from "@/components/content/post-cover";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { Container } from "@/components/layout/container";
import { solutionIcon } from "@/config/category-icons";
import { solutionHref } from "@/config/menus/solutions-menu";
import { whatsappLink } from "@/config/site";
import { formatCount } from "@/lib/catalog/format";
import type {
  BrandSummary,
  CategoryNode,
  ProductCard,
} from "@/lib/catalog/types";
import { getPublishedIndustries } from "@/lib/content/industries";
import { getPublishedPosts } from "@/lib/content/posts";
import { getPublishedServices } from "@/lib/content/services";
import { getPublishedSolutions } from "@/lib/content/solutions";
import { getSiteSettings } from "@/lib/settings";
import { cn } from "@/lib/utils";

/* ------------------------------------------------------------ categories */

export function CategoryStrip({ tree }: { tree: CategoryNode[] }) {
  return (
    <Container
      as="section"
      aria-labelledby="home-categories"
      className="py-12 lg:py-16"
    >
      <SectionHeading
        id="home-categories"
        eyebrow="Shop by category"
        title="What do you need to measure?"
        action={{ label: "All products", href: "/products" }}
      />
      <ul className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
        {tree.map((c) => (
          <li key={c.slug}>
            <CategoryTile category={c} />
          </li>
        ))}
        {/* Fills the last place of a row of five */}
        {tree.length % 5 ? (
          <li className="max-sm:odd:col-span-2">
            <Link
              href="/products"
              prefetch={false}
              className="group flex h-full flex-col justify-center rounded-2xl border border-dashed border-primary/40 bg-primary/5 p-4 transition-colors hover:border-primary sm:p-5"
            >
              <span className="font-heading font-semibold text-foreground sm:text-lg">
                Everything in one place
              </span>
              <span className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-primary">
                All products
                <ArrowRight
                  className="size-4 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </span>
            </Link>
          </li>
        ) : null}
      </ul>
    </Container>
  );
}

/* ------------------------------------------------------------ spotlights */

/** Three jobs with the instruments that do them. */
export function PopularJobs({ tree }: { tree: CategoryNode[] }) {
  return (
    <Container
      as="section"
      aria-labelledby="popular-jobs"
      className="py-12 lg:py-16"
    >
      <SectionHeading
        id="popular-jobs"
        eyebrow="Start from the job"
        title="Pick the instrument by the problem"
        text="Three common jobs and the instruments that do them."
      />
      <div className="mt-7">
        <Spotlights tree={tree} />
      </div>
    </Container>
  );
}

/* ---------------------------------------------------------- ready to ship */

export function ReadyToShip({ products }: { products: ProductCard[] }) {
  if (!products.length) return null;
  return (
    <section aria-labelledby="home-ready" className="border-y bg-muted/30">
      <Container className="py-12 lg:py-16">
        <SectionHeading
          id="home-ready"
          eyebrow="Ready to ship"
          title="In stock with a listed price"
          text="Order today and pay cash on delivery, anywhere in Bangladesh."
          action={{ label: "See more", href: "/products#ready" }}
        />
        <ProductGrid products={products} className="mt-7" />
      </Container>
    </section>
  );
}

/* --------------------------------------------------------------- services */

const SOLUTIONS_SHOWN = 6;

export async function ServicesGrid() {
  const [{ contact }, solutions, services] = await Promise.all([
    getSiteSettings(),
    getPublishedSolutions(),
    getPublishedServices(),
  ]);
  const calibration = services.find((s) => s.slug === "calibration");
  return (
    <section aria-labelledby="home-services" className="border-t bg-muted/30">
      <Container className="py-12 lg:py-16">
        <SectionHeading
          id="home-services"
          eyebrow="Services"
          title="Testing, calibration and inspection"
          text="Our engineers do the job on site or in our lab, with the same instruments we sell."
          action={{ label: "All solutions", href: "/solutions" }}
        />
        <ul
          className={cn(
            "mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3",
            phoneRow,
          )}
        >
          {solutions.slice(0, SOLUTIONS_SHOWN).map((s) => (
            <li key={s.slug}>
              <LinkCard
                href={solutionHref(s.slug)}
                icon={solutionIcon(s.icon)}
                cover={s.coverImage}
                title={s.name}
                text={s.summary}
              />
            </li>
          ))}
        </ul>

        {/* Calibration call-out */}
        <aside className="mt-5 grid overflow-hidden rounded-2xl bg-primary text-primary-foreground lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="flex flex-col justify-center p-6 sm:p-9">
            <BadgeCheck
              className="size-8"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <h3 className="mt-4 font-heading text-2xl font-semibold tracking-tight">
              Calibration with a certificate
            </h3>
            <p className="mt-2 max-w-xl leading-relaxed text-primary-foreground/85">
              Send us your multimeters, clamp meters, insulation testers,
              thermometers and gauges. We calibrate them and return each one
              with a certificate you can show your auditor.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <Link
                href="/request-quote?service=calibration"
                prefetch={false}
                className="rounded-full bg-background px-5 py-2.5 text-sm font-semibold text-foreground transition-colors hover:bg-background/90"
              >
                Book calibration
              </Link>
              <a
                href={whatsappLink(
                  contact.whatsapp,
                  "Hello SIRC, I need calibration for my instruments.",
                )}
                target="_blank"
                rel="noopener"
                className="inline-flex items-center gap-2 rounded-full border border-primary-foreground/40 px-5 py-2.5 text-sm font-semibold transition-colors hover:bg-primary-foreground/10"
              >
                <WhatsAppIcon className="size-4" aria-hidden="true" /> WhatsApp
              </a>
            </div>
          </div>
          <PostCover
            src={calibration?.coverImage ?? null}
            className="border-b-0 lg:[&_img]:h-full"
          />
        </aside>
      </Container>
    </section>
  );
}

/* ------------------------------------------------------------- industries */

const INDUSTRIES_SHOWN = 8;

export async function IndustryShelf({
  eyebrow = "Shop by industry",
  title = "Made for the place you work in",
  take = INDUSTRIES_SHOWN,
}: {
  eyebrow?: string;
  title?: string;
  take?: number;
}) {
  const industries = await getPublishedIndustries();
  if (!industries.length) return null;
  return (
    <Container
      as="section"
      aria-labelledby="industry-shelf"
      className="py-12 lg:py-16"
    >
      <SectionHeading
        id="industry-shelf"
        eyebrow={eyebrow}
        title={title}
        text="The instruments, services and checks that matter in each sector."
        action={{ label: "All industries", href: "/industries" }}
      />
      <div className="mt-7">
        <IndustryTiles industries={industries.slice(0, take)} />
      </div>
    </Container>
  );
}

/* ----------------------------------------------------------------- brands */

export function BrandStrip({
  brands,
  stats,
}: {
  brands: BrandSummary[];
  stats?: { products: number; brands: number; categories: number };
}) {
  return (
    <section
      id="brands"
      aria-labelledby="brand-wall"
      className="scroll-mt-24 border-y bg-muted/30"
    >
      <Container className="py-12 lg:py-16">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
          <SectionHeading
            id="brand-wall"
            eyebrow="Shop by brand"
            title="Brands we supply"
            text="Original instruments with manufacturer warranty."
          />
          {stats ? <StatStrip stats={stats} /> : null}
        </div>
        <BrandWall brands={brands} ask className="mt-7" />
      </Container>
    </section>
  );
}

/** How much is in the catalogue. */
export function StatStrip({
  stats,
}: {
  stats: { products: number; brands: number; categories: number };
}) {
  return (
    <dl className="grid w-fit grid-cols-3 divide-x rounded-2xl border bg-background shadow-sm">
      {[
        { value: stats.products, label: "Instruments" },
        { value: stats.brands, label: "Brands" },
        { value: stats.categories, label: "Categories" },
      ].map((s) => (
        <div
          key={s.label}
          className="flex flex-col-reverse px-4 py-3 text-center sm:px-5"
        >
          <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
            {s.label}
          </dt>
          <dd className="font-heading text-xl font-semibold text-foreground tabular-nums">
            {formatCount(s.value)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/* ----------------------------------------------------------------- guides */

/** The three newest articles. */
export async function LatestGuides() {
  const posts = (await getPublishedPosts()).slice(0, 3);
  if (!posts.length) return null;
  return (
    <Container
      as="section"
      aria-labelledby="home-guides"
      className="py-12 lg:py-16"
    >
      <SectionHeading
        id="home-guides"
        eyebrow="Guides"
        title="Choose, use and check your instruments"
        action={{ label: "All articles", href: "/blog" }}
      />
      <ul className={cn("mt-7 grid gap-5 md:grid-cols-3", phoneRow)}>
        {posts.map((p) => (
          <li key={p.slug}>
            <PostCard post={p} />
          </li>
        ))}
      </ul>
    </Container>
  );
}
