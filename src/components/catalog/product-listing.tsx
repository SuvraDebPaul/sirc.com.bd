// src/components/catalog/product-listing.tsx
// A list of products with filters. Long lists send only their first products with the page;
// the browser fetches the rest from `source` when the visitor starts to use the list.
import { type Facet, facetOptions, LIST_STEP } from "@/lib/catalog/listing";
import type { ProductCard } from "@/lib/catalog/types";
import { ProductBrowser } from "./product-browser";

/** Up to this many products, a second request costs more than it saves. */
const SEND_ALL = 2 * LIST_STEP;

export function ProductListing({
  products,
  source,
  facets,
  topNames,
  defaultSortLabel,
}: {
  products: ProductCard[];
  /** Address that answers with this same list, e.g. "/api/products/brand/fluke". */
  source: string;
  /** Which groups of choices to show, in order. */
  facets: Facet[];
  /** Display names of the main categories (for the "top" group). */
  topNames?: Record<string, string>;
  /** Label for the default order ("Best match" on search results). */
  defaultSortLabel?: string;
}) {
  const long = products.length > SEND_ALL;
  return (
    <ProductBrowser
      products={long ? products.slice(0, LIST_STEP) : products}
      total={products.length}
      source={long ? source : null}
      facets={facets.map((facet) => ({
        facet,
        options: facetOptions(products, facet, topNames),
      }))}
      defaultSortLabel={defaultSortLabel}
    />
  );
}
