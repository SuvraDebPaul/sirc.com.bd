// src/app/(public)/brand/[slug]/page.tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BrandLogo } from "@/components/catalog/brand-logo";
import { CatalogHero } from "@/components/catalog/catalog-hero";
import { AllProducts } from "@/components/catalog/listing-extras";
import { ProductListing } from "@/components/catalog/product-listing";
import { SectionHeading } from "@/components/catalog/section-heading";
import { HeroPicture } from "@/components/catalog/showcase-picture";
import {
  BrandWall,
  type TypeTile,
  TypeTiles,
} from "@/components/catalog/showcase-tiles";
import { Container } from "@/components/layout/container";
import { ListJsonLd, productItems } from "@/components/seo/json-ld";
import { subcategoryHref } from "@/config/catalog-menu";
import { brandPicture } from "@/config/showcase";
import { distinctCount } from "@/lib/catalog/copy";
import {
  getBrandCards,
  getBrandNames,
  getBrandProducts,
  getDirectory,
} from "@/lib/catalog/data";
import { plural } from "@/lib/catalog/format";
import type { ProductCard } from "@/lib/catalog/types";
import { openGraph } from "@/lib/seo";

type Props = PageProps<"/brand/[slug]">;

const TYPES_SHOWN = 14;

/** The kinds of instrument in a brand's range, largest first, each with one of its photos. */
function typesOf(products: ProductCard[]) {
  const types = new Map<string, TypeTile & { topSlug: string }>();
  for (const p of products) {
    const known = types.get(p.category.slug);
    if (known) {
      known.count++;
      known.photo ??= p.image;
    } else if (p.topSlug !== p.category.slug)
      types.set(p.category.slug, {
        name: p.category.name,
        href: subcategoryHref(p.topSlug, p.category.slug),
        count: 1,
        photo: p.image,
        topSlug: p.topSlug,
      });
  }
  return [...types.values()].sort((a, b) => b.count - a.count);
}

// The whole page is in the first HTML, with a real 404 for unknown addresses. Without this,
// Next.js answers 200 with a placeholder and sends the content after it.
export const ensureStatic = "navigation";
export const instant = false;

export async function generateStaticParams() {
  return (await getBrandNames()).map((b) => ({ slug: b.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const [[brand], products] = await Promise.all([
    getBrandCards([slug]),
    getBrandProducts(slug),
  ]);
  if (!brand) return { title: "Brand not found" };
  return {
    title: `${brand.name} instruments in Bangladesh`,
    description: `Genuine ${brand.name} test and measurement instruments: ${plural(products.length, "product")} with prices, specifications and quotations from SIRC Engineering.`,
    alternates: { canonical: `/brand/${brand.slug}` },
    openGraph: openGraph({
      url: `/brand/${brand.slug}`,
      ...(brand.photo ? { images: [brand.photo] } : {}),
    }),
  };
}

export default async function BrandPage({ params }: Props) {
  const { slug } = await params;
  const [brand] = await getBrandCards([slug]);
  if (!brand) notFound();

  const [products, directory, names] = await Promise.all([
    getBrandProducts(slug),
    getDirectory(),
    getBrandNames(),
  ]);
  const others = await getBrandCards(
    names
      .map((b) => b.slug)
      .filter((other) => other !== slug)
      .slice(0, 5),
  );
  const topNames = Object.fromEntries(directory.map((c) => [c.slug, c.name]));
  const categoryCount = distinctCount(products.map((p) => p.topSlug));

  const types = typesOf(products).slice(0, TYPES_SHOWN);

  return (
    <>
      <CatalogHero
        crumbs={[
          { label: "Products", href: "/products" },
          { label: brand.name },
        ]}
        badge={
          brand.logo ? (
            <BrandLogo
              name={brand.name}
              logo={brand.logo}
              sizes="(min-width: 640px) 128px, 112px"
              className="h-14 w-28 rounded-2xl border bg-white shadow-sm sm:h-16 sm:w-32"
            />
          ) : null
        }
        eyebrow="Brand"
        title={brand.name}
        description={`Genuine ${brand.name} instruments across ${categoryCount} ${
          categoryCount === 1 ? "category" : "categories"
        }, supplied with warranty, calibration support and delivery anywhere in Bangladesh.`}
        stats={[
          { value: products.length, label: "Products" },
          { value: categoryCount, label: "Categories" },
        ]}
        image={
          <HeroPicture
            picture={brandPicture(brand.slug)}
            photo={brand.photo}
            alt={`${brand.name} instruments`}
          />
        }
      />
      {types.length > 1 ? (
        <Container
          as="section"
          aria-labelledby="types"
          className="pt-8 lg:pt-10"
        >
          <h2
            id="types"
            className="mb-4 font-heading text-xl font-semibold tracking-tight"
          >
            What we supply from {brand.name}
          </h2>
          <TypeTiles types={types} topSlug={types[0].topSlug} />
        </Container>
      ) : null}
      <Container className="py-8 lg:py-12">
        <ProductListing
          products={products}
          source={`/api/products/brand/${brand.slug}`}
          facets={["top", "category"]}
          topNames={topNames}
        />
        <AllProducts
          title={`All ${brand.name} products by type`}
          products={products}
          groupBy="category"
        />
      </Container>
      <ListJsonLd
        name={`${brand.name} instruments in Bangladesh`}
        path={`/brand/${brand.slug}`}
        items={productItems(products)}
      />
      {others.length ? (
        <section
          aria-labelledby="other-brands"
          className="border-t bg-muted/30"
        >
          <Container className="py-12 lg:py-16">
            <SectionHeading
              id="other-brands"
              eyebrow="Compare"
              title="Other brands we supply"
              action={{ label: "All brands", href: "/products#brands" }}
            />
            <BrandWall brands={others} className="mt-7" />
          </Container>
        </section>
      ) : null}
    </>
  );
}
