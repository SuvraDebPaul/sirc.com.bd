// src/app/(public)/products/page.tsx
// Catalogue landing page: every category, every brand, and the priced in-stock shelf.
// Fully static: all three reads are cached and refreshed by updateTag("catalog").
import {
  ArrowRight,
  ArrowUpRight,
  MessageCircleQuestion,
  Search,
} from "lucide-react";
import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { CategoryIcon } from "@/components/catalog/category-icon";
import { ProductGrid } from "@/components/catalog/product-card";
import { SectionHeading } from "@/components/catalog/section-heading";
import {
  pictureGround,
  ShowcasePicture,
} from "@/components/catalog/showcase-picture";
import {
  BrandStrip,
  LatestGuides,
  PopularJobs,
  StatStrip,
} from "@/components/home/home-sections";
import { Container } from "@/components/layout/container";
import { breadcrumbLd, JsonLd } from "@/components/seo/json-ld";
import { Button } from "@/components/ui/button";
import { categoryHref, subcategoryHref } from "@/config/catalog-menu";
import { categoryPicture, pagePicture } from "@/config/showcase";
import { absoluteUrl } from "@/config/site";
import {
  getBrands,
  getCatalogStats,
  getCategoryTree,
  getReadyToShip,
} from "@/lib/catalog/data";
import { plural } from "@/lib/catalog/format";
import type { CategoryNode } from "@/lib/catalog/types";
import { openGraph } from "@/lib/seo";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Test & measurement instruments in Bangladesh",
  description:
    "Browse test and measurement instruments from Fluke, Hioki, Megger, Testo, Extech and more. Prices, specifications and quotations from SIRC Engineering, Bangladesh.",
  alternates: { canonical: "/products" },
  openGraph: openGraph({ url: "/products" }),
};

export default async function ProductsPage() {
  const [tree, brands, stats, ready] = await Promise.all([
    getCategoryTree(),
    getBrands(),
    getCatalogStats(),
    getReadyToShip(8),
  ]);

  return (
    <>
      <JsonLd
        data={[
          breadcrumbLd([{ label: "Products", href: "/products" }]),
          {
            "@type": "CollectionPage",
            name: "Test and measurement instruments",
            url: absoluteUrl("/products"),
            mainEntity: {
              "@type": "ItemList",
              numberOfItems: tree.length,
              itemListElement: tree.map((c, i) => ({
                "@type": "ListItem",
                position: i + 1,
                name: c.name,
                url: absoluteUrl(categoryHref(c.slug)),
              })),
            },
          },
        ]}
      />
      {/* ------------------------------------------------ hero */}
      <section className="relative isolate overflow-hidden border-b bg-muted/40">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10"
        >
          <div className="absolute inset-0 bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] bg-size-[40px_40px] opacity-50 mask-[radial-gradient(ellipse_at_top_right,black,transparent_65%)]" />
          <div className="absolute -top-40 right-0 size-[28rem] rounded-full bg-primary/10 blur-3xl" />
        </div>
        <Container className="grid items-center gap-8 py-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-14 lg:py-12">
          <div>
            <p className="text-xs font-semibold tracking-[0.2em] text-primary uppercase">
              Product catalogue
            </p>
            <h1 className="mt-3 font-heading text-3xl font-semibold tracking-tight text-balance text-foreground sm:text-4xl lg:text-5xl">
              Test &amp; measurement instruments for every job
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-pretty text-muted-foreground sm:text-lg">
              Genuine instruments from the brands engineers trust, with
              calibration support and delivery anywhere in Bangladesh.
            </p>
            <Form action="/search" className="mt-7 flex max-w-xl gap-2">
              <label className="relative flex-1">
                <span className="sr-only">Search the catalogue</span>
                <Search
                  className="pointer-events-none absolute top-1/2 left-4 size-4.5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  name="q"
                  placeholder="Model, brand or instrument type"
                  className="h-12 w-full rounded-full border bg-background pr-4 pl-11 text-[15px] shadow-sm outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                />
              </label>
              <button
                type="submit"
                className="h-12 rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-md shadow-primary/20 transition-colors hover:bg-primary/90"
              >
                Search
              </button>
            </Form>
            <div className="mt-7">
              <StatStrip stats={stats} />
            </div>
          </div>

          <ShowcasePicture
            picture={pagePicture("products")}
            alt="Power analyser, multimeter, thermal camera, clamp meter and power quality recorder"
            sizes="(min-width: 1024px) 620px, 100vw"
            eager
            className="h-auto w-full"
          />
        </Container>
      </section>

      {/* ------------------------------------------------ categories */}
      <Container
        as="section"
        aria-labelledby="categories"
        className="py-14 lg:py-20"
      >
        <SectionHeading
          id="categories"
          eyebrow="Shop by category"
          title="Find the right instrument"
          text={`${tree.length} categories, from multimeters and thermal cameras to relay test sets.`}
        />
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {tree.map((category) => (
            <li key={category.slug} className="flex">
              <CategoryCard category={category} />
            </li>
          ))}
          {/* Fills the last row when it has room */}
          <li
            className={cn(
              "hidden",
              tree.length % 2 && "sm:flex xl:hidden",
              tree.length % 3 && "xl:flex",
              tree.length % 3 === 1 && "xl:col-span-2",
            )}
          >
            <HelpCard />
          </li>
        </ul>
      </Container>

      {/* ------------------------------------------------ ready to ship */}
      {ready.length ? (
        <section aria-labelledby="ready" className="border-y bg-muted/30">
          <Container className="py-14 lg:py-20">
            <SectionHeading
              id="ready"
              eyebrow="Ready to ship"
              title="In stock with a listed price"
              text="Order today and pay cash on delivery."
            />
            <ProductGrid products={ready} className="mt-8" />
          </Container>
        </section>
      ) : null}

      <PopularJobs tree={tree} />
      <BrandStrip brands={brands} />
      <LatestGuides />
    </>
  );
}

/** Closes the category grid: for buyers who know the job but not the instrument. */
function HelpCard() {
  return (
    <div className="flex w-full flex-col justify-center rounded-2xl bg-primary p-6 text-primary-foreground sm:p-8">
      <span className="grid size-12 place-items-center rounded-xl bg-primary-foreground/15">
        <MessageCircleQuestion className="size-6" aria-hidden="true" />
      </span>
      <h3 className="mt-5 font-heading text-2xl font-semibold tracking-tight text-balance">
        Not sure which one you need?
      </h3>
      <p className="mt-2 max-w-md text-primary-foreground/85">
        Tell us what you want to measure. An engineer will suggest a model that
        fits the job and send a written price.
      </p>
      <Button
        asChild
        size="lg"
        variant="secondary"
        className="mt-6 self-start rounded-full px-6"
      >
        <Link href="/request-quote" prefetch={false}>
          Ask an engineer
          <ArrowRight aria-hidden="true" />
        </Link>
      </Button>
    </div>
  );
}

const SUBS_SHOWN = 5;

function CategoryCard({ category }: { category: CategoryNode }) {
  // Same order as the mega menu (Category.sortOrder)
  const subs = category.children;
  const extra = subs.length - SUBS_SHOWN;

  const picture = categoryPicture(category.slug);

  return (
    <article className="group/cat relative flex w-full flex-col overflow-hidden rounded-2xl border bg-card p-5 transition-all duration-200 hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5 sm:p-6">
      <div
        className={cn(
          "-mx-5 -mt-5 mb-5 aspect-[16/9] border-b p-4 sm:-mx-6 sm:-mt-6 sm:p-5",
          pictureGround,
        )}
      >
        <ShowcasePicture
          picture={picture}
          photo={category.photo}
          sizes="(min-width: 1280px) 400px, (min-width: 640px) 50vw, 100vw"
          className="transition-transform duration-500 group-hover/cat:scale-[1.03] motion-reduce:group-hover/cat:scale-100"
        />
      </div>
      <div className="relative -mt-11 flex items-end justify-between gap-4">
        <span className="grid size-12 place-items-center rounded-xl bg-primary text-primary-foreground ring-4 ring-card">
          <CategoryIcon
            slug={category.slug}
            className="size-6"
            strokeWidth={1.75}
          />
        </span>
        <span className="text-xs font-medium text-muted-foreground tabular-nums">
          {plural(category.count, "product")}
        </span>
      </div>

      <h3 className="mt-4 font-heading text-lg font-semibold tracking-tight">
        <Link
          href={categoryHref(category.slug)}
          prefetch={false}
          className="inline-flex items-center gap-1.5 hover:text-primary"
        >
          {category.name}
          <ArrowUpRight
            className="size-4 text-muted-foreground transition-all group-hover/cat:translate-x-0.5 group-hover/cat:-translate-y-0.5 group-hover/cat:text-primary"
            aria-hidden="true"
          />
        </Link>
      </h3>

      {subs.length ? (
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {subs.slice(0, SUBS_SHOWN).map((sub) => (
            <li key={sub.slug}>
              <Link
                href={subcategoryHref(category.slug, sub.slug)}
                prefetch={false}
                className="inline-block rounded-md bg-muted/70 px-2 py-1 text-xs text-foreground/80 transition-colors hover:bg-primary/10 hover:text-primary"
              >
                {sub.name}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}

      <Link
        href={categoryHref(category.slug)}
        prefetch={false}
        className="group/link mt-auto flex items-center gap-1.5 pt-5 text-sm font-semibold text-primary"
      >
        {extra > 0 ? `View all ${subs.length} types` : "View all"}
        <ArrowRight
          className="size-4 transition-transform group-hover/link:translate-x-0.5"
          aria-hidden="true"
        />
      </Link>
    </article>
  );
}
