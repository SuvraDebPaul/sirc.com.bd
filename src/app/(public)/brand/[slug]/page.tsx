// src/app/(public)/brand/[slug]/page.tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CatalogHero } from "@/components/catalog/catalog-hero";
import { ListingSkeleton } from "@/components/catalog/catalog-skeleton";
import { ProductBrowser } from "@/components/catalog/product-browser";
import { Container } from "@/components/layout/container";
import { distinctCount } from "@/lib/catalog/copy";
import {
  getBrand,
  getBrandProducts,
  getBrands,
  getCategoryTree,
} from "@/lib/catalog/data";

type Props = PageProps<"/brand/[slug]">;

export async function generateStaticParams() {
  const brands = await getBrands();
  return brands.map((b) => ({ slug: b.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const brand = await getBrand(slug);
  if (!brand) return { title: "Brand not found" };
  return {
    title: `${brand.name} instruments in Bangladesh`,
    description: `Genuine ${brand.name} test and measurement instruments: ${brand.count} products with prices, specifications and quotations from SIRC Engineering.`,
    alternates: { canonical: `/brand/${brand.slug}` },
  };
}

export default function BrandPage({ params }: Props) {
  return (
    <Suspense fallback={<ListingSkeleton />}>
      <BrandView params={params} />
    </Suspense>
  );
}

async function BrandView({ params }: Pick<Props, "params">) {
  const { slug } = await params;
  const brand = await getBrand(slug);
  if (!brand) notFound();

  const [products, tree] = await Promise.all([
    getBrandProducts(slug),
    getCategoryTree(),
  ]);
  const topNames = Object.fromEntries(tree.map((c) => [c.slug, c.name]));
  const categoryCount = distinctCount(products.map((p) => p.topSlug));

  return (
    <>
      <CatalogHero
        crumbs={[
          { label: "Products", href: "/products" },
          { label: brand.name },
        ]}
        badge={<Monogram name={brand.name} />}
        eyebrow="Brand"
        title={brand.name}
        description={`Genuine ${brand.name} instruments across ${categoryCount} ${
          categoryCount === 1 ? "category" : "categories"
        }, supplied with warranty, calibration support and delivery anywhere in Bangladesh.`}
        stats={[
          { value: brand.count, label: "Products" },
          { value: categoryCount, label: "Categories" },
        ]}
      />
      <Container className="py-8 lg:py-12">
        <ProductBrowser
          products={products}
          facets={["top", "category"]}
          topNames={topNames}
        />
      </Container>
    </>
  );
}

/** Text badge until real brand logos are uploaded (Brand.logoUrl). */
function Monogram({ name }: { name: string }) {
  const letters = name
    .replace(/[^A-Za-z0-9]/g, "")
    .slice(0, 2)
    .toUpperCase();
  return (
    <span className="grid size-14 shrink-0 place-items-center rounded-2xl border bg-background font-heading text-lg font-bold tracking-tight text-primary shadow-sm sm:size-16 sm:text-xl">
      {letters}
    </span>
  );
}
