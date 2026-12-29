// src/lib/catalog/buying.ts
// How a product can be bought: from the basket at its fixed price, or on quotation.
import type { ListItem } from "@/lib/cart/store";
import { caps } from "./naming";
import type { ProductDetail } from "./types";

export function buyingFacts(product: ProductDetail) {
  const price = product.priceMode === "FIXED" ? product.price : null;
  const outOfStock = product.stockStatus === "OUT_OF_STOCK";
  const item: Omit<ListItem, "quantity"> = {
    slug: product.slug,
    name: product.name,
    brand: product.brand && caps(product.brand.name),
    image: product.images[0]?.url ?? product.image,
    topSlug: product.topSlug,
    price: price || null,
  };
  return {
    /** Null when the price is on request. */
    price: price || null,
    outOfStock,
    /** Fixed price and in stock: can go in the basket. */
    buyable: Boolean(price) && !outOfStock,
    quoteHref: `/request-quote?product=${encodeURIComponent(product.slug)}`,
    /** What the basket and the quote list keep of it. */
    item,
  };
}
