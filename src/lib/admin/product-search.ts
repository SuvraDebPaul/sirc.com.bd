// src/lib/admin/product-search.ts
// Back-office product search: every word typed must match somewhere (name, model, SKU,
// slug, brand or category), so "fluke multimeter" finds Fluke products in Digital
// Multimeters instead of looking for that exact phrase.
import "server-only";
import type { Prisma } from "../../../generated/prisma/client";

const MAX_WORDS = 6;

export function productTextWhere(q: string): Prisma.ProductWhereInput {
  const words = q
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, MAX_WORDS);
  return {
    AND: words.map((w) => ({
      OR: [
        { name: { contains: w, mode: "insensitive" } },
        { model: { contains: w, mode: "insensitive" } },
        { sku: { contains: w, mode: "insensitive" } },
        { slug: { contains: w } },
        { brand: { name: { contains: w, mode: "insensitive" } } },
        { category: { name: { contains: w, mode: "insensitive" } } },
        {
          category: {
            parent: { name: { contains: w, mode: "insensitive" } },
          },
        },
      ],
    })),
  };
}
