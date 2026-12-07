// src/app/(public)/brand/[slug]/page.tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BrandLogo } from "@/components/catalog/brand-logo";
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
import { cn } from "@/lib/utils";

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
        badge={
          <BrandLogo
            name={brand.name}
            logo={brand.logo}
            sizes="(min-width: 640px) 128px, 112px"
            className={cn(
              "size-14 rounded-2xl border bg-white shadow-sm sm:size-16",
              brand.logo && "w-28 sm:w-32",
            )}
            initialsClassName="font-heading text-lg font-bold tracking-tight text-primary sm:text-xl"
          />
        }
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
