// src/lib/catalog/data.ts
// Every storefront read goes through these functions.
//
// Each one is `'use cache'` with cacheLife("max"): the result is computed once (at build,
// or on the first visit for pages not prerendered) and then served from the cache, so a
// visitor never touches Postgres. When products change, the admin calls
// updateTag("catalog") (or a narrower tag) and only the affected pages re-render.
import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import type {
  BrandSummary,
  CategoryNode,
  ProductCard,
  ProductDetail,
  ProductDocument,
  Ref,
  SpecRow,
  StockStatus,
} from "./types";

/* ---------------------------------------------------------------- helpers */

const ACTIVE = { status: "ACTIVE" } as const;

/** Columns a grid card needs, nothing more. */
const cardSelect = {
  slug: true,
  name: true,
  priceMode: true,
  price: true,
  compareAtPrice: true,
  stockStatus: true,
  isFeatured: true,
  brand: { select: { name: true, slug: true } },
  category: {
    select: { name: true, slug: true, parent: { select: { slug: true } } },
  },
  images: {
    select: { url: true },
    orderBy: { sortOrder: "asc" },
    take: 1,
  },
} as const;

type CardRow = {
  slug: string;
  name: string;
  priceMode: ProductCard["priceMode"];
  price: number | null;
  compareAtPrice: number | null;
  stockStatus: StockStatus;
  isFeatured: boolean;
  brand: Ref | null;
  category: Ref & { parent: { slug: string } | null };
  images: { url: string }[];
};

const toCard = (p: CardRow): ProductCard => ({
  slug: p.slug,
  name: p.name,
  brand: p.brand,
  category: { name: p.category.name, slug: p.category.slug },
  topSlug: p.category.parent?.slug ?? p.category.slug,
  priceMode: p.priceMode,
  price: p.price,
  compareAtPrice: p.compareAtPrice,
  stockStatus: p.stockStatus,
  image: p.images[0]?.url ?? null,
});

const stockRank: Record<StockStatus, number> = {
  IN_STOCK: 0,
  ON_ORDER: 1,
  OUT_OF_STOCK: 2,
};

/** Default "Recommended" order: featured, then in stock, then priced, then A–Z. */
const recommended = (a: CardRow, b: CardRow) =>
  Number(b.isFeatured) - Number(a.isFeatured) ||
  stockRank[a.stockStatus] - stockRank[b.stockStatus] ||
  Number(b.priceMode === "FIXED") - Number(a.priceMode === "FIXED") ||
  a.name.localeCompare(b.name);

const listCards = async (where: object, take?: number) => {
  const rows = (await prisma.product.findMany({
    where: { ...ACTIVE, ...where },
    select: cardSelect,
  })) as CardRow[];
  const sorted = rows.sort(recommended).map(toCard);
  return take ? sorted.slice(0, take) : sorted;
};

/** Specs are stored as JSON; keep only well-formed {label, value} rows. */
const toSpecs = (raw: unknown): SpecRow[] =>
  Array.isArray(raw)
    ? raw.flatMap((row) =>
        row && typeof row === "object" && "label" in row
          ? [
              {
                label: String(row.label ?? "")
                  .replace(/^\\+/, "")
                  .trim(),
                value: String((row as { value?: unknown }).value ?? "").trim(),
              },
            ]
          : [],
      )
    : [];

/**
 * Documents are stored as JSON. A document may be listed by name before its file is
 * uploaded: it keeps an empty url and the page offers to send it on request.
 */
const toDocuments = (raw: unknown): ProductDocument[] =>
  Array.isArray(raw)
    ? raw.flatMap((doc, i) => {
        if (!doc || typeof doc !== "object") return [];
        const { title: t, url: u } = doc as { title?: unknown; url?: unknown };
        const url = /^https?:\/\//.test(String(u ?? "")) ? String(u) : "";
        const title = String(t ?? "").trim();
        const readable = /[a-z]{4,}/i.test(title);
        // A name-only entry is only useful if the name says what it is
        if (!url && !readable) return [];
        return [{ url, title: readable ? title : `Product document ${i + 1}` }];
      })
    : [];

/* ------------------------------------------------------------- categories */

/** Top-level categories with their sub-categories and live product counts. */
export async function getCategoryTree(): Promise<CategoryNode[]> {
  "use cache";
  cacheLife("max");
  cacheTag("catalog", "categories");

  const [categories, counts] = await Promise.all([
    prisma.category.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        parentId: true,
      },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
    prisma.product.groupBy({
      by: ["categoryId"],
      where: ACTIVE,
      _count: { _all: true },
    }),
  ]);

  const countOf = new Map(counts.map((c) => [c.categoryId, c._count._all]));

  return categories
    .filter((c) => !c.parentId)
    .map((top) => {
      const children = categories
        .filter((c) => c.parentId === top.id)
        .map((c) => ({
          name: c.name,
          slug: c.slug,
          count: countOf.get(c.id) ?? 0,
        }))
        .filter((c) => c.count > 0);
      return {
        name: top.name,
        slug: top.slug,
        description: top.description,
        children,
        count:
          (countOf.get(top.id) ?? 0) +
          children.reduce((sum, c) => sum + c.count, 0),
      };
    })
    .filter((top) => top.count > 0);
}

export type CategoryMatch = {
  /** The top-level category (the one whose page shows sub-category chips). */
  top: CategoryNode;
  /** Set when the slug is a sub-category. */
  sub: (Ref & { count: number }) | null;
};

/** Finds a top category, or a sub-category under the given parent. */
export async function findCategory(
  slug: string,
  subSlug?: string,
): Promise<CategoryMatch | null> {
  const tree = await getCategoryTree();
  const top = tree.find((c) => c.slug === slug);
  if (!top) return null;
  if (!subSlug) return { top, sub: null };
  const sub = top.children.find((c) => c.slug === subSlug);
  return sub ? { top, sub } : null;
}

/** Every product in a top category (incl. its sub-categories), or in one sub-category. */
export async function getCategoryProducts(
  slug: string,
  subSlug?: string,
): Promise<ProductCard[]> {
  "use cache";
  cacheLife("max");
  cacheTag("catalog", `category:${slug}`);

  const where = subSlug
    ? { category: { slug: subSlug, parent: { slug } } }
    : { OR: [{ category: { slug } }, { category: { parent: { slug } } }] };
  return listCards(where);
}

/* ---------------------------------------------------------------- brands */

export async function getBrands(): Promise<BrandSummary[]> {
  "use cache";
  cacheLife("max");
  cacheTag("catalog", "brands");

  const brands = await prisma.brand.findMany({
    where: { isActive: true },
    select: {
      name: true,
      slug: true,
      logoUrl: true,
      _count: { select: { products: { where: ACTIVE } } },
    },
  });
  return brands
    .map((b) => ({
      name: b.name,
      slug: b.slug,
      logo: b.logoUrl,
      count: b._count.products,
    }))
    .filter((b) => b.count > 0)
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

export async function getBrand(slug: string) {
  const brands = await getBrands();
  return brands.find((b) => b.slug === slug) ?? null;
}

export async function getBrandProducts(slug: string): Promise<ProductCard[]> {
  "use cache";
  cacheLife("max");
  cacheTag("catalog", `brand:${slug}`);

  return listCards({ brand: { slug } });
}

/* -------------------------------------------------------------- products */

export async function getProduct(slug: string): Promise<ProductDetail | null> {
  "use cache";
  cacheLife("max");
  cacheTag("catalog", `product:${slug}`);

  const p = await prisma.product.findFirst({
    where: { ...ACTIVE, slug },
    select: {
      ...cardSelect,
      model: true,
      sku: true,
      summary: true,
      description: true,
      specs: true,
      features: true,
      includes: true,
      accessories: true,
      documents: true,
      warrantyMonths: true,
      countryOfOrigin: true,
      category: {
        select: {
          name: true,
          slug: true,
          parent: { select: { name: true, slug: true } },
        },
      },
      images: {
        select: { url: true, alt: true },
        orderBy: { sortOrder: "asc" },
      },
    },
  });
  if (!p) return null;

  const { parent } = p.category;
  return {
    ...toCard(p as unknown as CardRow),
    model: p.model,
    sku: p.sku,
    summary: p.summary,
    description: p.description,
    specs: toSpecs(p.specs),
    features: p.features,
    includes: p.includes,
    // The source sometimes repeats the box contents as "accessories"; show each item once
    accessories: p.accessories.filter((a) => !p.includes.includes(a)),
    documents: toDocuments(p.documents),
    warrantyMonths: p.warrantyMonths,
    countryOfOrigin: p.countryOfOrigin,
    images: p.images.map((img) => ({ url: img.url, alt: img.alt ?? p.name })),
    trail: parent
      ? [parent, { name: p.category.name, slug: p.category.slug }]
      : [{ name: p.category.name, slug: p.category.slug }],
  };
}

/** Same sub-category first (same brand preferred), topped up from the parent category. */
export async function getRelatedProducts(
  product: Pick<ProductCard, "slug" | "category" | "topSlug" | "brand">,
  take = 4,
): Promise<ProductCard[]> {
  "use cache";
  cacheLife("max");
  cacheTag("catalog", `category:${product.topSlug}`);

  const notSelf = { NOT: { slug: product.slug } };
  const sameSub = await listCards({
    ...notSelf,
    category: { slug: product.category.slug },
  });
  const brand = product.brand?.slug;
  sameSub.sort(
    (a, b) => Number(b.brand?.slug === brand) - Number(a.brand?.slug === brand),
  );
  if (sameSub.length >= take || product.topSlug === product.category.slug) {
    return sameSub.slice(0, take);
  }
  const more = await listCards(
    { ...notSelf, category: { parent: { slug: product.topSlug } } },
    take * 2,
  );
  const seen = new Set(sameSub.map((p) => p.slug));
  return [...sameSub, ...more.filter((p) => !seen.has(p.slug))].slice(0, take);
}

/** Priced, in-stock instruments for the "Ready to ship" shelf. */
export async function getReadyToShip(take = 8): Promise<ProductCard[]> {
  "use cache";
  cacheLife("max");
  cacheTag("catalog", "featured");

  return listCards({ priceMode: "FIXED", stockStatus: "IN_STOCK" }, take);
}

export async function getCatalogStats() {
  "use cache";
  cacheLife("max");
  cacheTag("catalog", "stats");

  const [products, brands, tree] = await Promise.all([
    prisma.product.count({ where: ACTIVE }),
    getBrands(),
    getCategoryTree(),
  ]);
  return { products, brands: brands.length, categories: tree.length };
}

/* ------------------------------------------------------- build-time params */

/**
 * Product pages prerendered at build. The rest are rendered on their first visit and
 * then cached (ISR), which keeps the build short and Neon usage low.
 */
export async function getPrerenderProductSlugs(limit = 60) {
  "use cache";
  cacheLife("max");
  cacheTag("catalog", "stats");

  const rows = await prisma.product.findMany({
    where: ACTIVE,
    select: { slug: true },
    orderBy: [{ isFeatured: "desc" }, { priceMode: "asc" }, { name: "asc" }],
    take: limit,
  });
  return rows.map((r) => r.slug);
}
