// src/components/catalog/product-card.tsx
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { discountPercent, formatPrice } from "@/lib/catalog/format";
import type { ProductCard as Product } from "@/lib/catalog/types";
import { cn } from "@/lib/utils";
import { ProductImage } from "./product-image";
import { StockBadge } from "./stock-badge";

export const productHref = (slug: string) => `/product/${slug}`;

/** Its price, or that you have to ask for it, and whether it's in stock. */
export function ProductPrice({ product }: { product: Product }) {
  const off = discountPercent(product.price, product.compareAtPrice);
  return (
    <div className="min-w-0">
      {product.priceMode === "FIXED" && product.price ? (
        <p className="flex items-baseline gap-2">
          <span className="text-lg font-semibold tracking-tight text-foreground tabular-nums">
            {formatPrice(product.price)}
          </span>
          {off && product.compareAtPrice ? (
            <s className="text-xs text-muted-foreground tabular-nums">
              {formatPrice(product.compareAtPrice)}
            </s>
          ) : null}
        </p>
      ) : (
        <p className="text-sm font-semibold text-foreground">
          Price on request
        </p>
      )}
      <StockBadge status={product.stockStatus} className="mt-1" />
    </div>
  );
}

export function ProductCard({
  product,
  className,
}: {
  product: Product;
  className?: string;
}) {
  const { slug, name, brand, category, topSlug } = product;
  const off = discountPercent(product.price, product.compareAtPrice);

  return (
    <article
      className={cn(
        "group/card relative flex flex-col overflow-hidden rounded-xl border bg-card transition-all duration-200",
        "hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-lg hover:shadow-primary/5 motion-reduce:hover:translate-y-0",
        className,
      )}
    >
      <div className="relative">
        <ProductImage
          src={product.image}
          alt={name}
          categorySlug={topSlug}
          brand={brand?.name}
          className="aspect-square border-b transition-transform duration-500 group-hover/card:scale-[1.03] motion-reduce:group-hover/card:scale-100"
        />
        {off ? (
          <span className="absolute top-3 left-3 rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold text-primary-foreground">
            −{off}%
          </span>
        ) : null}
      </div>

      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-center justify-between gap-2 text-[11px] font-semibold tracking-wider uppercase">
          <span className="max-w-3/4 shrink-0 truncate text-primary">
            {brand?.name ?? "SIRC"}
          </span>
          <span className="truncate font-medium tracking-normal text-muted-foreground normal-case">
            {category.name}
          </span>
        </div>

        <h3 className="line-clamp-2 text-[15px] leading-snug font-medium text-foreground">
          {/* The stretched link makes the whole card clickable */}
          <Link
            href={productHref(slug)}
            prefetch={false}
            className="outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
          >
            {name}
          </Link>
        </h3>

        <div className="mt-auto flex items-end justify-between gap-3 pt-3">
          <ProductPrice product={product} />
          <span
            aria-hidden="true"
            className="grid size-9 shrink-0 place-items-center rounded-full border text-muted-foreground transition-colors group-hover/card:border-primary group-hover/card:bg-primary group-hover/card:text-primary-foreground"
          >
            <ArrowUpRight className="size-4" />
          </span>
        </div>
      </div>
    </article>
  );
}

export function ProductGrid({
  products,
  className,
}: {
  products: Product[];
  className?: string;
}) {
  return (
    <ul
      className={cn(
        "grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4",
        className,
      )}
    >
      {products.map((p) => (
        <li key={p.slug} className="flex">
          <ProductCard product={p} className="w-full" />
        </li>
      ))}
    </ul>
  );
}

export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
      {Array.from({ length: count }, (_, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: static placeholders
        <li key={i} className="overflow-hidden rounded-xl border bg-card">
          <div className="aspect-square animate-pulse bg-muted/60" />
          <div className="space-y-2.5 p-4">
            <div className="h-3 w-1/3 animate-pulse rounded bg-muted" />
            <div className="h-4 w-full animate-pulse rounded bg-muted" />
            <div className="h-4 w-2/3 animate-pulse rounded bg-muted" />
            <div className="h-5 w-1/2 animate-pulse rounded bg-muted pt-3" />
          </div>
        </li>
      ))}
    </ul>
  );
}
