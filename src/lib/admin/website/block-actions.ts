// src/lib/admin/website/block-actions.ts
// What the editor asks about products while an article is written.
"use server";

import { productTextWhere } from "@/lib/admin/catalogue/product-search";
import { requireStaff } from "@/lib/auth/session";
import { getProductCards } from "@/lib/catalog/data";
import { formatPrice } from "@/lib/catalog/format";
import { shownProduct, shownSelect } from "@/lib/catalog/naming";
import type { ProductCard } from "@/lib/catalog/types";
import { prisma } from "@/lib/prisma";

export type ProductHit = {
  /** Its web address, which is what an article keeps. */
  id: string;
  name: string;
  detail: string;
};

/** Products on the website; with nothing typed, those changed last. */
export async function findProducts(q: string): Promise<ProductHit[]> {
  await requireStaff();
  const term = String(q).trim().slice(0, 100);
  const rows = await prisma.product.findMany({
    where: { ...(term ? productTextWhere(term) : {}), status: "ACTIVE" },
    orderBy: term ? { name: "asc" } : { updatedAt: "desc" },
    take: term ? 12 : 8,
    select: {
      ...shownSelect,
      slug: true,
      price: true,
      priceMode: true,
      category: { select: { name: true } },
    },
  });
  return rows.map((p) => ({
    id: p.slug,
    name: shownProduct(p),
    detail: [
      p.category.name,
      p.priceMode === "FIXED" && p.price
        ? formatPrice(p.price)
        : "Price on request",
    ].join(", "),
  }));
}

/** Their cards as the website shows them; those not on it are left out. */
export async function productCards(slugs: string[]): Promise<ProductCard[]> {
  await requireStaff();
  const wanted = [...new Set(slugs.map(String))].slice(0, 60);
  return wanted.length ? getProductCards(wanted) : [];
}
