// src/components/catalog/product-image.tsx
"use client";

import Image from "next/image";
import { useState } from "react";
import { cloudinaryLoader, isCloudinaryUrl } from "@/lib/images/cloudinary-url";
import { cn } from "@/lib/utils";
import { CategoryIcon } from "./category-icon";

type ProductImageProps = {
  src: string | null;
  alt: string;
  /** Top-level category slug: picks the placeholder icon. */
  categorySlug: string;
  brand?: string | null;
  sizes?: string;
  /** Above-the-fold images (the product page hero). */
  eager?: boolean;
  className?: string;
};

/**
 * A product photo that never shows a broken-image icon: without a photo, or when it can't be
 * loaded, the category's icon takes its place. The photo itself shows as soon as it arrives,
 * without waiting for the page's scripts.
 *
 * Photos uploaded to Cloudinary are resized by Cloudinary (its loader); any other URL is
 * served as-is (`unoptimized`). Neither uses Vercel's monthly image-optimisation quota.
 */
export function ProductImage({
  src,
  alt,
  categorySlug,
  brand,
  sizes = "(min-width: 1280px) 20vw, (min-width: 768px) 30vw, 50vw",
  eager = false,
  className,
}: ProductImageProps) {
  // The address that failed, so a new photo gets its own chance
  const [broken, setBroken] = useState<string | null>(null);

  return (
    <div
      className={cn(
        "relative isolate overflow-hidden bg-linear-to-br from-muted/70 via-background to-muted/40",
        className,
      )}
    >
      {src && src !== broken ? (
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          {...(isCloudinaryUrl(src)
            ? { loader: cloudinaryLoader }
            : { unoptimized: true })}
          loading={eager ? "eager" : "lazy"}
          fetchPriority={eager ? "high" : undefined}
          onError={() => setBroken(src)}
          // Transparent text: some browsers print the description while the photo loads
          className="object-contain p-[8%] text-transparent"
        />
      ) : (
        <Placeholder categorySlug={categorySlug} brand={brand} />
      )}
    </div>
  );
}

function Placeholder({
  categorySlug,
  brand,
}: Pick<ProductImageProps, "categorySlug" | "brand">) {
  return (
    <div
      aria-hidden="true"
      // @container: the icon tile below scales with the frame (cqw units)
      className="@container absolute inset-0 grid place-items-center"
    >
      {/* faint measurement grid */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] bg-size-[24px_24px] opacity-40 mask-[radial-gradient(ellipse_at_center,black_30%,transparent_75%)]" />
      <div className="relative flex flex-col items-center gap-[6cqw]">
        <span className="grid size-[clamp(2.75rem,26cqw,7rem)] place-items-center rounded-[22%] bg-background text-primary/80 shadow-sm ring-1 ring-border">
          <CategoryIcon
            slug={categorySlug}
            className="size-1/2"
            strokeWidth={1.5}
          />
        </span>
        {brand ? (
          <span className="text-[clamp(0.625rem,4cqw,0.875rem)] font-semibold uppercase tracking-[0.2em] text-muted-foreground/80">
            {brand}
          </span>
        ) : null}
      </div>
    </div>
  );
}
