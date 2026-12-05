// src/app/(public)/category/[slug]/[sub]/page.tsx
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

type Props = PageProps<"/category/[slug]/[sub]">;

// Every sub-category (~110 pages) is prerendered at build
export async function generateStaticParams() {
  const tree = await getCategoryTree();
  return tree.flatMap((top) =>
    top.children.map((sub) => ({ slug: top.slug, sub: sub.slug })),
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, sub } = await params;
  const match = await findCategory(slug, sub);
  if (!match?.sub) return { title: "Category not found" };
  return {
    title: match.sub.name,
    description: `Compare ${match.sub.count} ${match.sub.name.toLowerCase()}: prices, specifications and quotations from SIRC Engineering, Bangladesh.`,
    alternates: { canonical: subcategoryHref(slug, sub) },
  };
}

export default function SubcategoryPage({ params }: Props) {
  return (
    <Suspense fallback={<ListingSkeleton />}>
      <SubcategoryView params={params} />
    </Suspense>
  );
}

async function SubcategoryView({ params }: Pick<Props, "params">) {
  const { slug, sub: subSlug } = await params;
  const match = await findCategory(slug, subSlug);
  if (!match?.sub) notFound();

  const { top, sub } = match;
  const products = await getCategoryProducts(slug, subSlug);

  return (
    <>
      <CatalogHero
        crumbs={[
          { label: "Products", href: "/products" },
          { label: top.name, href: categoryHref(top.slug) },
          { label: sub.name },
        ]}
        badge={
          <HeroIconBadge>
            <CategoryIcon slug={top.slug} />
          </HeroIconBadge>
        }
        eyebrow={top.name}
        title={sub.name}
        description={listingIntro(sub.name, products)}
        stats={[
          { value: sub.count, label: "Products" },
          {
            value: distinctCount(products.map((p) => p.brand?.slug)),
            label: "Brands",
          },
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
      />
      <Container className="py-8 lg:py-12">
        <ProductBrowser products={products} facets={["brand"]} />
      </Container>
    </>
  );
}
