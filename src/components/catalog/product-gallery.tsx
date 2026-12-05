// src/components/catalog/product-gallery.tsx
"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { ProductImage } from "./product-image";

type ProductGalleryProps = {
  images: { url: string; alt: string }[];
  name: string;
  categorySlug: string;
  brand?: string | null;
};

/** Main photo + thumbnails. With one (or no) photo it is just the main frame. */
export function ProductGallery({
  images,
  name,
  categorySlug,
  brand,
}: ProductGalleryProps) {
  const [index, setIndex] = useState(0);
  const current = images[index] ?? null;

  return (
    <div className="flex flex-col gap-3">
      <ProductImage
        key={current?.url ?? "none"}
        src={current?.url ?? null}
        alt={current?.alt ?? name}
        categorySlug={categorySlug}
        brand={brand}
        sizes="(min-width: 1024px) 45vw, 100vw"
        eager
        className="aspect-square rounded-2xl border bg-card"
      />

      {images.length > 1 ? (
        <ul className="grid grid-cols-5 gap-2">
          {images.map((img, i) => (
            <li key={img.url}>
              <button
                type="button"
                onClick={() => setIndex(i)}
                aria-label={`Show photo ${i + 1} of ${images.length}`}
                aria-current={i === index}
                className={cn(
                  "block w-full overflow-hidden rounded-lg border-2 transition-colors",
                  i === index
                    ? "border-primary"
                    : "border-transparent hover:border-border",
                )}
              >
                <ProductImage
                  src={img.url}
                  alt=""
                  categorySlug={categorySlug}
                  sizes="96px"
                  className="aspect-square"
                />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
