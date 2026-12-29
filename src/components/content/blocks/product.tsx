// src/components/content/blocks/product.tsx
// A product in an article, with its photo and price as they are in the shop now.
import { ProductPrice, productHref } from "@/components/catalog/product-card";
import { ProductImage } from "@/components/catalog/product-image";
import type { ProductCard } from "@/lib/catalog/types";
import { BlockLink } from "./block-link";

export const ProductBlock = ({
  product,
  still,
}: {
  product: ProductCard;
  still?: boolean;
}) => (
  <div className="@container">
    <div className="group/card relative flex flex-col overflow-hidden rounded-2xl border bg-card transition-[border-color,box-shadow] @md:flex-row [&:hover:has(a)]:border-primary/40 [&:hover:has(a)]:shadow-md">
      <ProductImage
        src={product.image}
        alt={product.name}
        categorySlug={product.topSlug}
        brand={product.brand?.name}
        sizes="(min-width: 768px) 224px, 100vw"
        className="aspect-[4/3] shrink-0 border-b @md:aspect-auto @md:min-h-48 @md:w-52 @md:border-r @md:border-b-0"
      />
      <div className="flex min-w-0 flex-1 flex-col p-5">
        <p className="flex flex-wrap items-baseline gap-x-2 text-xs text-muted-foreground">
          <span className="font-semibold tracking-wider text-primary uppercase">
            {product.brand?.name ?? "SIRC"}
          </span>
          {product.category.name}
        </p>
        <p className="mt-1.5 font-heading text-lg leading-snug font-semibold text-foreground">
          {/* The stretched link makes the whole card clickable */}
          <BlockLink
            href={productHref(product.slug)}
            still={still}
            className="outline-none [a&]:after:absolute [a&]:after:inset-0 [a&]:after:rounded-2xl focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
          >
            {product.name}
          </BlockLink>
        </p>
        <div className="mt-auto flex flex-wrap items-end justify-between gap-x-4 gap-y-3 pt-4">
          <ProductPrice product={product} />
          <BlockLink
            href={`/request-quote?product=${product.slug}`}
            still={still}
            className="relative rounded text-sm font-semibold text-primary outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            Request a quotation
          </BlockLink>
        </div>
      </div>
    </div>
  </div>
);
