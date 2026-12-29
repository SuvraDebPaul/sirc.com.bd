// src/lib/admin/catalogue/taxonomy.ts
// Back-office reads for categories (two levels: category › subcategory) and brands,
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
  /** How many of them the website shows. */
  live: number;
  /** How many have stock records: they, and so their category, can't be deleted. */
  stocked: number;
  /** Home-slider slides listing one of these products as a model. */
  slides: number;
};

export type CategoryTreeRow = CategoryRow & {
  children: CategoryRow[];
  /** Products here and in every subcategory: what deleting it removes. */
  totalProducts: number;
  totalLive: number;
  totalStocked: number;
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

/** Products per category or brand: all of them, on the website, and with stock records. */
async function productCounts(by: "categoryId" | "brandId") {
  const [groups, stocked] = await Promise.all([
    prisma.product.groupBy({ by: [by, "status"], _count: { _all: true } }),
    prisma.product.groupBy({
      by: [by],
      where: {
        OR: [{ stockChanges: { some: {} } }, { serials: { some: {} } }],
      },
      _count: { _all: true },
    }),
  ]);
  const sum = (rows: typeof groups) =>
    rows.reduce((n, g) => n + g._count._all, 0);
  return (id: string | null) => {
    const mine = groups.filter((g) => g[by] === id);
    return {
      products: sum(mine),
      live: sum(mine.filter((g) => g.status === "ACTIVE")),
      stocked: stocked.find((g) => g[by] === id)?._count._all ?? 0,
    };
  };
}

export async function listCategoryTree() {
  const me = await requireStaff();
  await io();
  const [categories, countOf, owners] = await Promise.all([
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
    productCounts("categoryId"),
    slideOwners(),
  ]);
  const row = (c: (typeof categories)[number]): CategoryRow => ({
    ...c,
    ...countOf(c.id),
    slides: owners.byCategory.get(c.id)?.size ?? 0,
  });

  const tree: CategoryTreeRow[] = categories
    .filter((c) => !c.parentId)
    .map((top) => {
      const children = categories.filter((c) => c.parentId === top.id).map(row);
      const self = row(top);
      const total = (key: "products" | "live" | "stocked") =>
        self[key] + children.reduce((n, c) => n + c[key], 0);
      return {
        ...self,
        children,
        totalProducts: total("products"),
        totalLive: total("live"),
        totalStocked: total("stocked"),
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
  /** How many of them the website shows. */
  live: number;
  /** How many have stock records: they, and so their brand, can't be deleted. */
  stocked: number;
  slides: number;
  /** Quotations and invoices with its products. */
  quoted: number;
  invoiced: number;
};

/** How many quotations and invoices each brand is on. */
const brandPapers = () =>
  prisma.$queryRaw<{ id: string; quoted: number; invoiced: number }[]>`
    SELECT p."brandId" AS id,
           count(DISTINCT l.quotation)::int AS quoted,
           count(DISTINCT l.invoice)::int AS invoiced
    FROM (
      SELECT "productId", "quotationId" AS quotation, NULL AS invoice
      FROM quotation_items
      UNION ALL
      SELECT i."productId", NULL, i."invoiceId"
      FROM invoice_items i JOIN invoices v ON v.id = i."invoiceId"
      WHERE v.status NOT IN ('DRAFT', 'VOID')
    ) l
    JOIN products p ON p.id = l."productId"
    WHERE p."brandId" IS NOT NULL
    GROUP BY p."brandId"`;

export async function listBrands() {
  const me = await requireStaff();
  await io();
  const [brands, countOf, owners, papers] = await Promise.all([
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
    productCounts("brandId"),
    slideOwners(),
    brandPapers(),
  ]);
  const rows: BrandRow[] = brands.map((b) => {
    const on = papers.find((p) => p.id === b.id);
    return {
      ...b,
      ...countOf(b.id),
      slides: owners.byBrand.get(b.id)?.size ?? 0,
      quoted: on?.quoted ?? 0,
      invoiced: on?.invoiced ?? 0,
    };
  });
  return { me, rows, unbranded: countOf(null).products };
}
