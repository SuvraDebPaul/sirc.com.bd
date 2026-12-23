// src/components/content/instrument-shelf.tsx
// A row of instruments under a solution, service, industry, activity or article: product cards with photos, and
// links to the categories they come from.
import { ProductGrid } from "@/components/catalog/product-card";
import { SectionHeading } from "@/components/catalog/section-heading";
import { Container } from "@/components/layout/container";
import type { ProductCard } from "@/lib/catalog/types";
import { PillLinks } from "./parts";

export function InstrumentShelf({
  products,
  categories = [],
  eyebrow = "From our catalogue",
  title = "Instruments for this work",
  text = "The same kinds of instruments are available to buy, with calibration.",
}: {
  products: ProductCard[];
  categories?: { label: string; href: string }[];
  eyebrow?: string;
  title?: string;
  text?: string;
}) {
  if (!products.length && !categories.length) return null;
  return (
    <section aria-labelledby="instruments" className="border-y bg-muted/30">
      <Container className="py-12 lg:py-16">
        <SectionHeading
          id="instruments"
          eyebrow={eyebrow}
          title={title}
          text={text}
        />
        {products.length ? (
          <ProductGrid products={products} className="mt-7 md:grid-cols-4" />
        ) : null}
        {categories.length ? (
          <div className="mt-6">
            <PillLinks links={categories} />
          </div>
        ) : null}
      </Container>
    </section>
  );
}
