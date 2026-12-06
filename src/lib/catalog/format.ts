// src/lib/catalog/format.ts
// Display helpers. Safe to import from server and client components.
import type { StockStatus } from "./types";

// "en-IN" groups in lakhs/crores (৳16,83,373), which is how prices are read in Bangladesh
const taka = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

export const formatPrice = (amount: number) => `৳${taka.format(amount)}`;

/** "৳10,000 – ৳1,00,000", or a single price when there is no (higher) max. */
export const formatPriceRange = (min: number, max?: number | null) =>
  max && max > min
    ? `${formatPrice(min)} – ${formatPrice(max)}`
    : formatPrice(min);

export const formatCount = (n: number) => taka.format(n);

export const plural = (n: number, one: string, many = `${one}s`) =>
  `${formatCount(n)} ${n === 1 ? one : many}`;

export const stockLabel: Record<StockStatus, string> = {
  IN_STOCK: "In stock",
  ON_ORDER: "Ships on order",
  OUT_OF_STOCK: "Out of stock",
};

/** Dot + text colours for the stock badge. */
export const stockTone: Record<StockStatus, string> = {
  IN_STOCK:
    "text-emerald-700 dark:text-emerald-400 [--dot:var(--color-emerald-500)]",
  ON_ORDER: "text-amber-700 dark:text-amber-400 [--dot:var(--color-amber-500)]",
  OUT_OF_STOCK: "text-muted-foreground [--dot:var(--color-zinc-400)]",
};

/** Share of the list price saved, rounded. Null when there is no real discount. */
export const discountPercent = (price: number | null, was: number | null) =>
  price && was && was > price ? Math.round(((was - price) / was) * 100) : null;
