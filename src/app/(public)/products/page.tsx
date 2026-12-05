// src/app/(public)/products/page.tsx
// Catalogue landing page: every category, every brand, and the priced in-stock shelf.
// Fully static: all three reads are cached and refreshed by updateTag("catalog").
import { ArrowRight, ArrowUpRight, Search } from "lucide-react";
import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { CategoryIcon } from "@/components/catalog/category-icon";
import { ProductGrid } from "@/components/catalog/product-card";
import { Container } from "@/components/layout/container";
import { categoryHref, subcategoryHref } from "@/config/catalog-menu";
import {
  getBrands,
  getCatalogStats,
  getCategoryTree,
  getReadyToShip,
} from "@/lib/catalog/data";
import { formatCount } from "@/lib/catalog/format";
import type { CategoryNode } from "@/lib/catalog/types";

export const metadata: Metadata = {
  title: "All products",
  description:
    "Browse test and measurement instruments from Fluke, Hioki, Megger, FLIR, Testo and more. Prices, specifications and quotations from SIRC Engineering, Bangladesh.",
  alternates: { canonical: "/products" },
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
      {/* ------------------------------------------------ hero */}
      <section className="relative isolate overflow-hidden border-b bg-muted/40">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10"
        >
          <div className="absolute inset-0 bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] bg-size-[40px_40px] opacity-50 mask-[radial-gradient(ellipse_at_top_right,black,transparent_65%)]" />
          <div className="absolute -top-40 right-0 size-[28rem] rounded-full bg-primary/10 blur-3xl" />
        </div>
        <Container className="grid gap-10 py-12 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-end lg:py-16">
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
          </div>

          <dl className="grid grid-cols-3 divide-x rounded-2xl border bg-background/80 shadow-sm backdrop-blur">
            {[
              { value: stats.products, label: "Instruments" },
              { value: stats.brands, label: "Brands" },
              { value: stats.categories, label: "Categories" },
            ].map((s) => (
              <div
                key={s.label}
                className="flex flex-col-reverse px-4 py-5 text-center sm:px-6"
              >
                <dt className="mt-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  {s.label}
                </dt>
                <dd className="font-heading text-2xl font-semibold text-foreground tabular-nums sm:text-3xl">
                  {formatCount(s.value)}
                </dd>
              </div>
            ))}
          </dl>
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
          text="Fifteen categories, from multimeters and thermal cameras to relay test sets."
        />
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {tree.map((category) => (
            <li key={category.slug} className="flex">
              <CategoryCard category={category} />
            </li>
          ))}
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

      {/* ------------------------------------------------ brands */}
      <Container
        as="section"
        aria-labelledby="brands"
        className="py-14 lg:py-20"
      >
        <SectionHeading
          id="brands"
          eyebrow="Shop by brand"
          title="Brands we supply"
          text="Original instruments with manufacturer warranty."
        />
        <ul className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {brands.map((brand) => (
            <li key={brand.slug}>
              <Link
                href={`/brand/${brand.slug}`}
                prefetch={false}
                className="group flex items-center gap-3 rounded-xl border bg-card p-3 transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md motion-reduce:hover:translate-y-0"
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-lg bg-muted font-heading text-sm font-bold text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                  {brand.name
                    .replace(/[^A-Za-z0-9]/g, "")
                    .slice(0, 2)
                    .toUpperCase()}
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-foreground">
                    {brand.name}
                  </span>
                  <span className="block text-xs text-muted-foreground tabular-nums">
                    {formatCount(brand.count)} products
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </>
  );
}

const SUBS_SHOWN = 5;

function CategoryCard({ category }: { category: CategoryNode }) {
  // Same order as the mega menu (Category.sortOrder)
  const subs = category.children;
  const extra = subs.length - SUBS_SHOWN;

  return (
    <article className="group/cat relative flex w-full flex-col rounded-2xl border bg-card p-5 transition-all duration-200 hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <span className="grid size-12 place-items-center rounded-xl bg-primary/10 text-primary transition-colors group-hover/cat:bg-primary group-hover/cat:text-primary-foreground">
          <CategoryIcon
            slug={category.slug}
            className="size-6"
            strokeWidth={1.75}
          />
        </span>
        <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground tabular-nums">
          {formatCount(category.count)} products
        </span>
      </div>

      <h3 className="mt-5 font-heading text-lg font-semibold tracking-tight">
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

function SectionHeading({
  id,
  eyebrow,
  title,
  text,
}: {
  id: string;
  eyebrow: string;
  title: string;
  text?: string;
}) {
  return (
    <div className="max-w-2xl">
      <p className="text-xs font-semibold tracking-[0.18em] text-primary uppercase">
        {eyebrow}
      </p>
      <h2
        id={id}
        className="mt-2 font-heading text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
      >
        {title}
      </h2>
      {text ? <p className="mt-2 text-muted-foreground">{text}</p> : null}
    </div>
  );
}
