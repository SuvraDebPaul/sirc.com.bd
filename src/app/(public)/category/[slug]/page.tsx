// src/app/(public)/category/[slug]/page.tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CatalogHero } from "@/components/catalog/catalog-hero";
import {
  BuyingGuide,
  CategoryBrands,
  MoreCategories,
} from "@/components/catalog/listing-extras";
import { ProductListing } from "@/components/catalog/product-listing";
import { HeroPicture } from "@/components/catalog/showcase-picture";
import { TypeTiles } from "@/components/catalog/showcase-tiles";
import { Container } from "@/components/layout/container";
import { ListJsonLd, productItems } from "@/components/seo/json-ld";
import { categoryHref, subcategoryHref } from "@/config/catalog-menu";
import { categoryPicture } from "@/config/showcase";
import {
  categoryTitle,
  distinctCount,
  listingIntro,
  splitDescription,
} from "@/lib/catalog/copy";
import {
  findCategory,
  getCategoryProducts,
  getDirectory,
} from "@/lib/catalog/data";
import { plural } from "@/lib/catalog/format";
import { openGraph, pageTitle, withClosing } from "@/lib/seo";

// The whole page is in the first HTML, with a real 404 for unknown addresses. Without this,
// Next.js answers 200 with a placeholder and sends the content after it.
export const ensureStatic = "navigation";
export const instant = false;

// Every category with products is prerendered at build
export async function generateStaticParams() {
  return (await getDirectory()).map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/category/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const match = await findCategory(slug);
  if (!match) return { title: "Category not found" };
  return {
    title: pageTitle(categoryTitle(match.top)),
    description: match.top.description?.trim()
      ? withClosing(
          splitDescription(match.top.description).intro,
          `See ${plural(match.top.count, "product")} with specifications and quotations.`,
        )
      : `Browse ${match.top.count} ${match.top.name.toLowerCase()} instruments: prices, specifications and quotations from SIRC Engineering, Bangladesh.`,
    alternates: { canonical: categoryHref(slug) },
    openGraph: openGraph({
      url: categoryHref(slug),
      ...(match.top.photo ? { images: [match.top.photo] } : {}),
    }),
  };
}

export default async function CategoryPage({
  params,
}: PageProps<"/category/[slug]">) {
  const { slug } = await params;
  const match = await findCategory(slug);
  if (!match) notFound();

  const { top } = match;
  const products = await getCategoryProducts(slug);
  const about = splitDescription(top.description);

  return (
    <>
      <CatalogHero
        crumbs={[{ label: "Products", href: "/products" }, { label: top.name }]}
        eyebrow="Category"
        title={top.name}
        description={
          about.intro || listingIntro(`${top.name} instruments`, products)
        }
        stats={[
          { value: top.count, label: "Products" },
          {
            value: distinctCount(products.map((p) => p.brand?.slug)),
            label: "Brands",
          },
        ]}
        image={
          <HeroPicture
            picture={categoryPicture(top.slug)}
            photo={top.photo}
            alt={`${top.name} instruments`}
          />
        }
      />
      {top.children.length > 1 ? (
        <Container
          as="section"
          aria-labelledby="types"
          className="pt-8 lg:pt-10"
        >
          <h2
            id="types"
            className="mb-4 font-heading text-xl font-semibold tracking-tight"
          >
            Browse by type
          </h2>
          <TypeTiles
            topSlug={top.slug}
            types={top.children.map((c) => ({
              ...c,
              href: subcategoryHref(top.slug, c.slug),
            }))}
          />
        </Container>
      ) : null}
      <Container className="py-8 lg:py-12">
        <ProductListing
          products={products}
          source={`/api/products/category/${top.slug}`}
          facets={["category", "brand"]}
        />
      </Container>
      <ListJsonLd
        name={categoryTitle(top)}
        path={categoryHref(top.slug)}
        items={productItems(products)}
      />
      <CategoryBrands name={top.name} products={products} />
      <BuyingGuide topSlug={top.slug} name={top.name} guide={about.guide} />
      <MoreCategories current={top.slug} />
    </>
  );
}
