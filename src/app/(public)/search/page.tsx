// src/app/(public)/search/page.tsx
// Site search. The query string makes this page dynamic, so it renders inside <Suspense>;
// the product index itself is cached (see lib/catalog/search.ts), so a search costs no
// database work.

import type { Metadata } from "next";
import { Suspense } from "react";
import { CatalogHero } from "@/components/catalog/catalog-hero";
import { ListingSkeleton } from "@/components/catalog/catalog-skeleton";
import { ProductListing } from "@/components/catalog/product-listing";
import { SearchForm } from "@/components/catalog/search-form";
import { BrandStrip, CategoryStrip } from "@/components/home/home-sections";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { Container } from "@/components/layout/container";
import { whatsappLink } from "@/config/site";
import { getBrands, getCategories } from "@/lib/catalog/data";
import { formatCount, plural } from "@/lib/catalog/format";
import {
  cleanQuery,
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
  const q = cleanQuery((await searchParams).q);

  const [index, tree, brands] = await Promise.all([
    getSearchIndex(),
    getCategories(),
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
        eyebrow="Search"
        title={q ? `Results for “${q}”` : "Search the catalogue"}
        description={description}
        stats={q && total ? [{ value: total, label: "Matches" }] : []}
      />

      <Container className="pt-6">
        <SearchForm
          defaultValue={q}
          placeholder="Model, brand or instrument type, e.g. Fluke 87V"
          className="max-w-2xl"
        />
      </Container>

      {products.length ? (
        <Container className="py-8 lg:py-10">
          <ProductListing
            key={q}
            products={products}
            source={`/api/search?q=${encodeURIComponent(q)}`}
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
                  <WhatsAppIcon className="size-4" aria-hidden="true" /> Ask on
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
