// src/app/(public)/category/[slug]/[sub]/page.tsx

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CatalogHero } from "@/components/catalog/catalog-hero";
import {
  AllProducts,
  BuyingGuide,
  CategoryBrands,
} from "@/components/catalog/listing-extras";
import { ProductListing } from "@/components/catalog/product-listing";
import { HeroPicture } from "@/components/catalog/showcase-picture";
import { Container } from "@/components/layout/container";
import { ListJsonLd, productItems } from "@/components/seo/json-ld";
import { categoryHref, subcategoryHref } from "@/config/catalog-menu";
import { distinctCount, listingIntro } from "@/lib/catalog/copy";
import {
  findCategory,
  getCategoryProducts,
  getDirectory,
} from "@/lib/catalog/data";
import { openGraph, pageTitle } from "@/lib/seo";

type Props = PageProps<"/category/[slug]/[sub]">;

// The whole page is in the first HTML, with a real 404 for unknown addresses. Without this,
// Next.js answers 200 with a placeholder and sends the content after it.
export const ensureStatic = "navigation";
export const instant = false;

// Every sub-category (~110 pages) is prerendered at build
export async function generateStaticParams() {
  return (await getDirectory()).flatMap((top) =>
    top.children.map((sub) => ({ slug: top.slug, sub: sub.slug })),
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, sub } = await params;
  const match = await findCategory(slug, sub);
  if (!match?.sub) return { title: "Category not found" };
  return {
    title: pageTitle(`${match.sub.name} price in Bangladesh`),
    description: `Compare ${match.sub.count} ${match.sub.name.toLowerCase()}: prices, specifications and quotations from SIRC Engineering, Bangladesh.`,
    alternates: { canonical: subcategoryHref(slug, sub) },
    openGraph: openGraph({
      url: subcategoryHref(slug, sub),
      ...(match.sub.photo ? { images: [match.sub.photo] } : {}),
    }),
  };
}

export default async function SubcategoryPage({ params }: Props) {
  const { slug, sub: subSlug } = await params;
  const match = await findCategory(slug, subSlug);
  if (!match?.sub) notFound();

  const { top, sub } = match;
  const products = await getCategoryProducts(slug, subSlug);
  const brandCount = distinctCount(products.map((p) => p.brand?.slug));

  return (
    <>
      <CatalogHero
        crumbs={[
          { label: "Products", href: "/products" },
          { label: top.name, href: categoryHref(top.slug) },
          { label: sub.name },
        ]}
        eyebrow={top.name}
        title={sub.name}
        description={listingIntro(sub.name, products)}
        stats={[
          { value: sub.count, label: "Products" },
          ...(brandCount ? [{ value: brandCount, label: "Brands" }] : []),
        ]}
        chips={[
          {
            label: `All ${top.name}`,
            href: categoryHref(top.slug),
            count: top.count,
          },
          ...top.children.map((c) => ({
            label: c.name,
            href: subcategoryHref(top.slug, c.slug),
            count: c.count,
            active: c.slug === sub.slug,
          })),
        ]}
        chipsLabel={`More in ${top.name}`}
        image={
          <HeroPicture
            picture={null}
            photo={sub.photo}
            alt={`${sub.name} example`}
          />
        }
      />
      <Container className="py-8 lg:py-12">
        <ProductListing
          products={products}
          source={`/api/products/category/${top.slug}/${sub.slug}`}
          facets={["brand"]}
        />
        <AllProducts
          title={`All ${sub.name.toLowerCase()} by brand`}
          products={products}
        />
      </Container>
      <ListJsonLd
        name={`${sub.name} in Bangladesh`}
        path={subcategoryHref(top.slug, sub.slug)}
        items={productItems(products)}
      />
      <CategoryBrands name={sub.name} products={products} />
      <BuyingGuide
        topSlug={top.slug}
        name={top.name}
        prices={{ name: sub.name, products }}
      />
    </>
  );
}
