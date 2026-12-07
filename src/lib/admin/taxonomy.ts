// src/lib/admin/taxonomy.ts
// Back-office reads for categories (two levels: category › sub-category) and brands,
// with the numbers the delete dialog shows ("this also deletes 312 products").
import "server-only";
import { io } from "next/cache";
import { requireStaff } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

export type CategoryRow = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  /** Icon name picked in the back office (null: built-in or generic). */
  icon: string | null;
  isActive: boolean;
  parentId: string | null;
  /** Products filed directly under this category. */
  products: number;
  /** Home-slider slides showing one of these products. */
  slides: number;
};

export type CategoryTreeRow = CategoryRow & {
  children: CategoryRow[];
  /** Products here and in every sub-category: what deleting it removes. */
  totalProducts: number;
  totalSlides: number;
};

/** Which slides each category / brand would take with it. */
async function slideOwners() {
  const slides = await prisma.featuredProduct.findMany({
    select: { product: { select: { categoryId: true, brandId: true } } },
  });
  const byCategory = new Map<string, number>();
  const byBrand = new Map<string, number>();
  for (const { product } of slides) {
    byCategory.set(
      product.categoryId,
      (byCategory.get(product.categoryId) ?? 0) + 1,
    );
    if (product.brandId)
      byBrand.set(product.brandId, (byBrand.get(product.brandId) ?? 0) + 1);
  }
  return { byCategory, byBrand };
}

export async function listCategoryTree() {
  const me = await requireStaff();
  await io();
  const [categories, counts, owners] = await Promise.all([
    prisma.category.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        icon: true,
        isActive: true,
        parentId: true,
      },
    }),
    prisma.product.groupBy({ by: ["categoryId"], _count: { _all: true } }),
    slideOwners(),
  ]);
  const countOf = new Map(counts.map((c) => [c.categoryId, c._count._all]));
  const row = (c: (typeof categories)[number]): CategoryRow => ({
    ...c,
    products: countOf.get(c.id) ?? 0,
    slides: owners.byCategory.get(c.id) ?? 0,
  });

  const tree: CategoryTreeRow[] = categories
    .filter((c) => !c.parentId)
    .map((top) => {
      const children = categories.filter((c) => c.parentId === top.id).map(row);
      const self = row(top);
      return {
        ...self,
        children,
        totalProducts:
          self.products + children.reduce((n, c) => n + c.products, 0),
        totalSlides: self.slides + children.reduce((n, c) => n + c.slides, 0),
      };
    });
  return { me, tree };
}

export type BrandRow = {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  isActive: boolean;
  products: number;
  slides: number;
};

export async function listBrands() {
  const me = await requireStaff();
  await io();
  const [brands, counts, owners] = await Promise.all([
    prisma.brand.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        slug: true,
        logoUrl: true,
        isActive: true,
      },
    }),
    prisma.product.groupBy({
      by: ["brandId"],
      where: { brandId: { not: null } },
      _count: { _all: true },
    }),
    slideOwners(),
  ]);
  const countOf = new Map(counts.map((c) => [c.brandId, c._count._all]));
  const rows: BrandRow[] = brands.map((b) => ({
    ...b,
    products: countOf.get(b.id) ?? 0,
    slides: owners.byBrand.get(b.id) ?? 0,
  }));
  return { me, rows };
}
