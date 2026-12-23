// src/app/(public)/category/[slug]/page.tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CatalogHero, HeroIconBadge } from "@/components/catalog/catalog-hero";
import { ListingSkeleton } from "@/components/catalog/catalog-skeleton";
import { CategoryIcon } from "@/components/catalog/category-icon";
import {
  BuyingGuide,
  CategoryBrands,
  MoreCategories,
} from "@/components/catalog/listing-extras";
import { ProductBrowser } from "@/components/catalog/product-browser";
import { HeroPicture } from "@/components/catalog/showcase-picture";
import { TypeTiles } from "@/components/catalog/showcase-tiles";
import { Container } from "@/components/layout/container";
import { ItemListJsonLd } from "@/components/seo/json-ld";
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
  getCategoryTree,
} from "@/lib/catalog/data";
import { metaDescription, pageTitle } from "@/lib/seo";

// Every category with products is prerendered at build
export async function generateStaticParams() {
  const tree = await getCategoryTree();
  return tree.map((c) => ({ slug: c.slug }));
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
      ? metaDescription(splitDescription(match.top.description).intro)
      : `Browse ${match.top.count} ${match.top.name.toLowerCase()} instruments: prices, specifications and quotations from SIRC Engineering, Bangladesh.`,
    alternates: { canonical: categoryHref(slug) },
  };
}

export default function CategoryPage({
  params,
}: PageProps<"/category/[slug]">) {
  // params are awaited inside <Suspense> so unknown URLs still get an instant shell
  return (
    <Suspense fallback={<ListingSkeleton />}>
      <CategoryView params={params} />
    </Suspense>
  );
}

async function CategoryView({
  params,
}: Pick<PageProps<"/category/[slug]">, "params">) {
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
        badge={
          <HeroIconBadge>
            <CategoryIcon slug={top.slug} />
          </HeroIconBadge>
        }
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
        <ProductBrowser products={products} facets={["category", "brand"]} />
      </Container>
      <ItemListJsonLd
        name={categoryTitle(top)}
        path={categoryHref(top.slug)}
        products={products}
      />
      <CategoryBrands name={top.name} products={products} />
      <BuyingGuide topSlug={top.slug} name={top.name} guide={about.guide} />
      <MoreCategories current={top.slug} />
    </>
  );
}
