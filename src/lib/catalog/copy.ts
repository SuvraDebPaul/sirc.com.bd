// src/lib/catalog/copy.ts
// Short, generated intro lines for listing pages until real copy is written
// (Category.description in the DB wins whenever it is filled in).
import type { ProductCard } from "./types";

/** "Fluke, Hioki and Extech" from the most common brands in a list. */
export function topBrandNames(products: ProductCard[], take = 3): string[] {
  const counts = new Map<string, number>();
  for (const p of products) {
    if (p.brand) counts.set(p.brand.name, (counts.get(p.brand.name) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, take)
    .map(([name]) => name);
}

export const joinNames = (names: string[]) =>
  names.length <= 1
    ? (names[0] ?? "")
    : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

export function listingIntro(name: string, products: ProductCard[]) {
  const brands = topBrandNames(products);
  const from = brands.length ? ` from ${joinNames(brands)}` : "";
  return `${name}${from}, supplied with genuine warranty, calibration support and delivery anywhere in Bangladesh.`;
}

export const distinctCount = (values: (string | undefined | null)[]) =>
  new Set(values.filter(Boolean)).size;
