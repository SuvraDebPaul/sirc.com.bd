// src/lib/cart/actions.ts
// Current price and availability for products in the visitor's basket.
"use server";

import { shownProduct, shownSelect } from "@/lib/catalog/naming";
import { prisma } from "@/lib/prisma";
import { MAX_LINES } from "./limits";

export type LiveItem = {
  slug: string;
  name: string;
  price: number | null;
  /** Fixed price, active and not out of stock: can be ordered online. */
  buyable: boolean;
  /** Why not, when it can't be ordered. */
  reason?: "removed" | "quote-only" | "out-of-stock";
};

export async function getLiveItems(slugs: string[]): Promise<LiveItem[]> {
  const wanted = [
    ...new Set(slugs.filter((s) => typeof s === "string" && s.length <= 200)),
  ].slice(0, MAX_LINES);
  if (!wanted.length) return [];

  const rows = await prisma.product.findMany({
    where: { slug: { in: wanted } },
    select: {
      slug: true,
      ...shownSelect,
      status: true,
      priceMode: true,
      price: true,
      stockStatus: true,
    },
  });

  return wanted.map((slug) => {
    const p = rows.find((r) => r.slug === slug);
    if (!p || p.status !== "ACTIVE")
      return {
        slug,
        name: p ? shownProduct(p) : "",
        price: null,
        buyable: false,
        reason: "removed",
      };
    if (p.priceMode !== "FIXED" || !p.price)
      return {
        slug,
        name: shownProduct(p),
        price: null,
        buyable: false,
        reason: "quote-only",
      };
    if (p.stockStatus === "OUT_OF_STOCK")
      return {
        slug,
        name: shownProduct(p),
        price: p.price,
        buyable: false,
        reason: "out-of-stock",
      };
    return { slug, name: shownProduct(p), price: p.price, buyable: true };
  });
}
