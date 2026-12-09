// src/app/(public)/category/[slug]/page.tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CatalogHero, HeroIconBadge } from "@/components/catalog/catalog-hero";
import { ListingSkeleton } from "@/components/catalog/catalog-skeleton";
import { CategoryIcon } from "@/components/catalog/category-icon";
import { ProductBrowser } from "@/components/catalog/product-browser";
import { Container } from "@/components/layout/container";
import { categoryHref, subcategoryHref } from "@/config/catalog-menu";
import { distinctCount, listingIntro } from "@/lib/catalog/copy";
import {
  findCategory,
  getCategoryProducts,
  getCategoryTree,
} from "@/lib/catalog/data";
import { metaDescription } from "@/lib/seo";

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
    title: `${match.top.name} instruments`,
    description: match.top.description?.trim()
      ? metaDescription(match.top.description)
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
          top.description ?? listingIntro(`${top.name} instruments`, products)
        }
        stats={[
          { value: top.count, label: "Products" },
          {
            value: distinctCount(products.map((p) => p.brand?.slug)),
            label: "Brands",
          },
        ]}
        chips={[
          {
            label: "All",
            href: categoryHref(top.slug),
            count: top.count,
            active: true,
          },
          ...top.children.map((c) => ({
            label: c.name,
            href: subcategoryHref(top.slug, c.slug),
            count: c.count,
          })),
        ]}
      />
      <Container className="py-8 lg:py-12">
        <ProductBrowser products={products} facets={["category", "brand"]} />
      </Container>
    </>
  );
}
