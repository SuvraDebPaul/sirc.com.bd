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
  /** Home-slider slides listing one of these products as a model. */
  slides: number;
};

export type CategoryTreeRow = CategoryRow & {
  children: CategoryRow[];
  /** Products here and in every sub-category: what deleting it removes. */
  totalProducts: number;
  totalSlides: number;
};

/** Which home-slider slides list a product of each category / brand (deleting it
 * takes those models off the slides; the slides themselves stay). */
async function slideOwners() {
  const links = await prisma.heroSlideProduct.findMany({
    select: {
      slideId: true,
      product: { select: { categoryId: true, brandId: true } },
    },
  });
  const byCategory = new Map<string, Set<string>>();
  const byBrand = new Map<string, Set<string>>();
  const note = (map: Map<string, Set<string>>, key: string, slide: string) =>
    map.set(key, (map.get(key) ?? new Set()).add(slide));
  for (const { slideId, product } of links) {
    note(byCategory, product.categoryId, slideId);
    if (product.brandId) note(byBrand, product.brandId, slideId);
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
    slides: owners.byCategory.get(c.id)?.size ?? 0,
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
        // A slide may list products from several of these: count it once
        totalSlides: new Set(
          [top, ...categories.filter((c) => c.parentId === top.id)].flatMap(
            (c) => [...(owners.byCategory.get(c.id) ?? [])],
          ),
        ).size,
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
    slides: owners.byBrand.get(b.id)?.size ?? 0,
  }));
  return { me, rows };
}
