// src/app/(public)/search/page.tsx
// Site search. The query string makes this page dynamic, so it renders inside <Suspense>;
// the product index itself is cached (see lib/catalog/search.ts), so a search costs no
// database work.
import { MessageCircle, Search } from "lucide-react";
import type { Metadata } from "next";
import Form from "next/form";
import { Suspense } from "react";
import { CatalogHero, HeroIconBadge } from "@/components/catalog/catalog-hero";
import { ListingSkeleton } from "@/components/catalog/catalog-skeleton";
import { ProductBrowser } from "@/components/catalog/product-browser";
import { BrandStrip, CategoryStrip } from "@/components/home/home-sections";
import { Container } from "@/components/layout/container";
import { whatsappLink } from "@/config/site";
import { getBrands, getCategoryTree } from "@/lib/catalog/data";
import { formatCount, plural } from "@/lib/catalog/format";
import {
  getSearchIndex,
  MAX_RESULTS,
  searchProducts,
} from "@/lib/catalog/search";
import { getSiteSettings } from "@/lib/settings";

export const metadata: Metadata = {
  title: "Search",
  description: "Search SIRC Engineering's test and measurement catalogue.",
  // Result pages are endless variations of the catalogue; keep them out of the index
  robots: { index: false, follow: true },
};

type SearchProps = {
  searchParams: Promise<{ q?: string | string[] }>;
};

export default function SearchPage({ searchParams }: SearchProps) {
  return (
    <Suspense fallback={<ListingSkeleton />}>
      <SearchView searchParams={searchParams} />
    </Suspense>
  );
}

async function SearchView({ searchParams }: SearchProps) {
  const { contact } = await getSiteSettings();
  const whatsappUrl = (message?: string) =>
    whatsappLink(contact.whatsapp, message);
  const raw = (await searchParams).q;
  const q = (Array.isArray(raw) ? raw[0] : (raw ?? "")).trim().slice(0, 100);

  const [index, tree, brands] = await Promise.all([
    getSearchIndex(),
    getCategoryTree(),
    getBrands(),
  ]);
  const { products, total } = q
    ? searchProducts(index, q)
    : { products: [], total: 0 };
  const topNames = Object.fromEntries(tree.map((c) => [c.slug, c.name]));

  const description = !q
    ? `Search ${formatCount(index.length)} instruments by name, model number, brand or type.`
    : total
      ? total > MAX_RESULTS
        ? `Showing the best ${MAX_RESULTS} of ${formatCount(total)} matches. Add a word to narrow it down.`
        : `${plural(total, "product")} ${total === 1 ? "matches" : "match"} your search.`
      : "Nothing in the catalogue matches. Try a shorter model number or a different word.";

  return (
    <>
      <CatalogHero
        crumbs={[{ label: "Products", href: "/products" }, { label: "Search" }]}
        badge={
          <HeroIconBadge>
            <Search />
          </HeroIconBadge>
        }
        eyebrow="Search"
        title={q ? `Results for “${q}”` : "Search the catalogue"}
        description={description}
        stats={q && total ? [{ value: total, label: "Matches" }] : []}
      />

      <Container className="pt-6">
        <Form action="/search" role="search" className="flex max-w-2xl gap-2">
          <label className="relative flex-1">
            <span className="sr-only">Search products</span>
            <Search
              className="pointer-events-none absolute top-1/2 left-4 size-4.5 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              key={q}
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Model, brand or instrument type, e.g. Fluke 87V"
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
      </Container>

      {products.length ? (
        <Container className="py-8 lg:py-10">
          <ProductBrowser
            key={q}
            products={products}
            facets={["top", "brand"]}
            topNames={topNames}
            defaultSortLabel="Best match"
          />
        </Container>
      ) : (
        <>
          {q ? (
            <Container className="pt-8">
              <div className="flex flex-col gap-4 rounded-2xl border border-dashed bg-muted/30 p-6 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-heading text-lg font-semibold">
                    Can't find “{q}”?
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    We source instruments beyond this catalogue. Send us the
                    model and we'll reply with availability and a price.
                  </p>
                </div>
                <a
                  href={whatsappUrl(
                    `Hello SIRC, do you have "${q}"? Please share availability and price.`,
                  )}
                  target="_blank"
                  rel="noopener"
                  className="inline-flex shrink-0 items-center gap-2 rounded-full bg-foreground px-5 py-2.5 text-sm font-semibold text-background transition-colors hover:bg-primary"
                >
                  <MessageCircle className="size-4" aria-hidden="true" /> Ask on
                  WhatsApp
                </a>
              </div>
            </Container>
          ) : null}
          <CategoryStrip tree={tree} />
          <BrandStrip brands={brands} />
        </>
      )}
    </>
  );
}
