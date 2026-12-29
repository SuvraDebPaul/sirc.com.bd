// src/lib/catalog/listing.ts
// How a product list is filtered. Used on the server (counting the choices) and in the
// browser (applying them), so it stays free of server code.
import type { ProductCard } from "./types";

/** Products a list shows at first, and adds with every "Load more". */
export const LIST_STEP = 24;

export type Facet = "category" | "top" | "brand";

export type Option = { value: string; label: string; count: number };

/** What a product counts as in one group of choices. */
export function facetOf(
  product: ProductCard,
  facet: Facet,
): { value: string; name: string } | null {
  switch (facet) {
    case "brand":
      return (
        product.brand && { value: product.brand.slug, name: product.brand.name }
      );
    case "top":
      return { value: product.topSlug, name: product.topSlug };
    case "category":
      // Products filed on the main category itself (no sub-category) go together as "General"
      return {
        value: product.category.slug,
        name:
          product.category.slug === product.topSlug
            ? "General"
            : product.category.name,
      };
  }
}

/** Every choice with its count, most common first. */
export function facetOptions(
  products: ProductCard[],
  facet: Facet,
  topNames: Record<string, string> = {},
): Option[] {
  const options = new Map<string, Option>();
  for (const p of products) {
    const o = facetOf(p, facet);
    if (!o) continue;
    const known = options.get(o.value);
    if (known) known.count++;
    else
      options.set(o.value, {
        value: o.value,
        label: facet === "top" ? (topNames[o.value] ?? o.name) : o.name,
        count: 1,
      });
  }
  return [...options.values()].sort(
    (a, b) => b.count - a.count || a.label.localeCompare(b.label),
  );
}
