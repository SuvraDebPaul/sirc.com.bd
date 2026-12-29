// src/components/admin/website/blocks/use-products.ts
// The products shown in an article while it's being written or previewed: their photo, price
// and stock as they are now.
"use client";

import { useEffect, useState } from "react";
import { productCards } from "@/lib/admin/website/block-actions";
import type { ProductCard } from "@/lib/catalog/types";

type Known = ReadonlyMap<string, ProductCard | null>;

/** Null for one that isn't on the website, nothing for one that's still on its way. */
export function useProducts(
  slugs: string[],
  /** Known already. */
  start: ProductCard[] = [],
): Known {
  const [known, setKnown] = useState<Known>(
    () => new Map(start.map((p) => [p.slug, p])),
  );
  const missing = slugs.filter((slug) => !known.has(slug)).join();
  useEffect(() => {
    if (!missing) return;
    let here = true;
    const asked = missing.split(",");
    productCards(asked).then(
      (cards) => {
        if (!here) return;
        setKnown(
          (now) =>
            new Map([
              ...now,
              ...asked.map(
                (slug) =>
                  [slug, cards.find((c) => c.slug === slug) ?? null] as const,
              ),
            ]),
        );
      },
      // No connection: it stays "Loading…", and is asked for again next time
      () => {},
    );
    return () => {
      here = false;
    };
  }, [missing]);
  return known;
}
