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
 * A product photo that never shows a broken-image icon.
 *
 * The branded placeholder is always rendered underneath; the photo fades in on top
 * only once it has actually loaded. Missing or blocked URLs simply leave the
 * placeholder visible.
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
  // An above-the-fold photo shows straight away instead of waiting for JavaScript
  const [loaded, setLoaded] = useState(eager);

  return (
    <div
      className={cn(
        "relative isolate overflow-hidden bg-linear-to-br from-muted/70 via-background to-muted/40",
        className,
      )}
    >
      <Placeholder categorySlug={categorySlug} brand={brand} hidden={loaded} />
      {src ? (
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
          // next/image also fires onLoad for images that finished (or failed) before
          // hydration, so check the photo really has pixels
          onLoad={(e) => setLoaded(e.currentTarget.naturalWidth > 0)}
          onError={() => setLoaded(false)}
          className={cn(
            "object-contain p-[8%] transition-opacity duration-300",
            loaded ? "opacity-100" : "opacity-0",
          )}
        />
      ) : null}
    </div>
  );
}

function Placeholder({
  categorySlug,
  brand,
  hidden,
}: {
  categorySlug: string;
  brand?: string | null;
  hidden: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        // @container: the icon tile below scales with the frame (cqw units)
        "@container absolute inset-0 grid place-items-center transition-opacity duration-300",
        hidden && "opacity-0",
      )}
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
