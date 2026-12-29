// src/lib/catalog/data.ts
// The catalogue as the website's lists show it. (A product's own page: product-page.ts.)
//
// Each read is `'use cache: remote'` with cacheLife("max"): the result is computed once and
// then kept in the host's shared cache, so a visitor never touches Postgres. Plain
// `'use cache'` only lives in one server's memory: on Vercel, drawing a page that isn't
// saved yet would read the catalogue from the database again. A save in the back office
// refreshes the labels (labels.ts) of what it changed, and only those pages are made again.
//
// The database plan has a monthly transfer limit, so reads stay small: see rows.ts.
import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import { label } from "./labels";
import {
  type CardRow,
  cardRows,
  type Directory,
  filedIn,
  inCategory,
  ofBrand,
  READY,
  readBrandNames,
  readBrands,
  readCategory,
  readDirectory,
  toCard,
  variedRows,
  withPhoto,
  withSlugs,
} from "./rows";
import type {
  BrandSummary,
  CategoryNode,
  ProductCard,
  Ref,
  StockStatus,
} from "./types";

/* ----------------------------------------------------------------- order */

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
  a.name.localeCompare(b.name) ||
  a.slug.localeCompare(b.slug);

/**
 * The recommended order, taking turns between types (or brands): a long list opens with a bit
 * of everything instead of a dozen look-alikes. Only among products of the same standing, so
 * what's in stock with a price still comes first.
 */
function inTurns(rows: CardRow[], kind: "brandSlug" | "categorySlug") {
  const levels = Map.groupBy(rows.toSorted(recommended), (p) =>
    [p.isFeatured, p.stockStatus, p.priceMode].join(),
  );
  return [...levels.values()].flatMap((level) => {
    const kinds = [...Map.groupBy(level, (p) => p[kind]).values()].sort(
      (a, b) => b.length - a.length,
    );
    return level.flatMap((_, turn) => kinds.flatMap((k) => k[turn] ?? []));
  });
}

/* ------------------------------------------------------------- categories */

/** Main categories with products and their sub-categories: names only, in menu order. */
export async function getDirectory(): Promise<Directory> {
  "use cache: remote";
  cacheLife("max");
  cacheTag(label.catalog, label.directory);

  return readDirectory();
}

/** One main category: its sub-categories with products, the counts, and photos. */
async function getCategory(slug: string): Promise<CategoryNode | null> {
  "use cache: remote";
  cacheLife("max");
  cacheTag(label.catalog, label.counts(slug));

  const [top, ...subs] = await readCategory(slug);
  if (!top?.main) return null;
  const children = subs
    .filter((c) => c.count > 0)
    .map(({ name, slug, count, photo }) => ({ name, slug, count, photo }));
  return {
    name: top.name,
    slug: top.slug,
    description: top.description,
    children,
    photo: top.photo ?? children.find((c) => c.photo)?.photo ?? null,
    count: top.count + children.reduce((sum, c) => sum + c.count, 0),
  };
}

/** Some main categories, or every one, in menu order; those without products left out. */
export async function getCategories(only?: string[]): Promise<CategoryNode[]> {
  const slugs = (await getDirectory())
    .map((c) => c.slug)
    .filter((slug) => !only || only.includes(slug));
  return (await Promise.all(slugs.map(getCategory))).filter(
    (c): c is CategoryNode => Boolean(c?.count),
  );
}

export type CategoryMatch = {
  /** The top-level category (the one whose page shows sub-category chips). */
  top: CategoryNode;
  /** Set when the slug is a sub-category. */
  sub: CategoryNode["children"][number] | null;
};

/** Finds a top category, or a sub-category under the given parent. */
export async function findCategory(
  slug: string,
  subSlug?: string,
): Promise<CategoryMatch | null> {
  const [top] = await getCategories([slug]);
  if (!top) return null;
  if (!subSlug) return { top, sub: null };
  const sub = top.children.find((c) => c.slug === subSlug);
  return sub ? { top, sub } : null;
}

/** The categories after this one in menu order, starting again at the top. */
export async function getNextCategories(current: string, take: number) {
  const slugs = (await getDirectory()).map((c) => c.slug);
  const at = slugs.indexOf(current);
  const next = [...slugs.slice(at + 1), ...slugs.slice(0, Math.max(at, 0))];
  const found = await getCategories(next.slice(0, take));
  return found.sort((a, b) => next.indexOf(a.slug) - next.indexOf(b.slug));
}

/** What's filed directly in one category. A main category's list is made of these. */
async function getShelfRows(top: string, sub: string | null) {
  "use cache: remote";
  cacheLife("max");
  cacheTag(label.catalog, label.list(top, sub));

  return cardRows(filedIn(top, sub));
}

/** Every product in a top category (incl. its sub-categories), or in one sub-category. */
export async function getCategoryProducts(
  slug: string,
  subSlug?: string,
): Promise<ProductCard[]> {
  const top = (await getDirectory()).find((c) => c.slug === slug);
  if (!top) return [];
  if (subSlug)
    return top.children.some((c) => c.slug === subSlug)
      ? inTurns(await getShelfRows(slug, subSlug), "brandSlug").map(toCard)
      : [];
  const shelves = await Promise.all(
    [null, ...top.children.map((c) => c.slug)].map((sub) =>
      getShelfRows(slug, sub),
    ),
  );
  return inTurns(shelves.flat(), "categorySlug").map(toCard);
}

/* ---------------------------------------------------------------- brands */

/** Brands with products, those with the most first: names only. */
export async function getBrandNames(): Promise<Ref[]> {
  "use cache: remote";
  cacheLife("max");
  cacheTag(label.catalog, label.brandNames);

  return readBrandNames();
}

/** Every brand with products, for the brand walls. */
export async function getBrands(): Promise<BrandSummary[]> {
  "use cache: remote";
  cacheLife("max");
  cacheTag(label.catalog, label.brands);

  return readBrands();
}

/** A brand's name, logo and photo. */
async function getBrandCard(slug: string) {
  "use cache: remote";
  cacheLife("max");
  cacheTag(label.catalog, label.brandCard(slug));

  const [brand] = await readBrands(slug);
  if (!brand) return null;
  const { count: _, ...card } = brand;
  return card;
}

/** Some brands with products, in the order given; the count is left to the page. */
export async function getBrandCards(slugs: string[]) {
  const known = new Set((await getBrandNames()).map((b) => b.slug));
  const cards = await Promise.all(
    slugs.filter((slug) => known.has(slug)).map(getBrandCard),
  );
  return cards.filter((b) => b !== null);
}

async function getBrandRows(slug: string) {
  "use cache: remote";
  cacheLife("max");
  cacheTag(label.catalog, label.brand(slug));

  return cardRows(ofBrand(slug));
}

export async function getBrandProducts(slug: string): Promise<ProductCard[]> {
  const known = (await getBrandNames()).some((b) => b.slug === slug);
  return known
    ? inTurns(await getBrandRows(slug), "categorySlug").map(toCard)
    : [];
}

/* ------------------------------------------------------ a few instruments */

/** Shown one by one, so a save refreshes the page only when it's one of these. */
const labelled = (cards: ProductCard[]) => {
  if (cards.length) cacheTag(...cards.map((c) => label.card(c.slug)));
  return cards;
};

/** These products, in this order; those not on the website are left out. */
export async function getProductCards(slugs: string[]): Promise<ProductCard[]> {
  "use cache: remote";
  cacheLife("max");
  cacheTag(label.catalog, ...slugs.slice(0, 60).map(label.card));

  const cards = (await cardRows(withSlugs(slugs))).map(toCard);
  return slugs.flatMap((slug) => cards.find((p) => p.slug === slug) ?? []);
}

/**
 * Instruments to show on a solution or service page, with photos: the ones its text links to,
 * then others from its categories, taken in turn and from different sub-categories.
 */
export async function getInstrumentsFor(
  linked: string[],
  categories: string[],
  take = 4,
): Promise<ProductCard[]> {
  "use cache: remote";
  cacheLife("max");
  cacheTag(label.catalog, label.directory);
  if (linked.length) cacheTag(...linked.slice(0, 60).map(label.card));

  const named = linked.length
    ? (await cardRows(withSlugs(linked))).filter((p) => p.image).map(toCard)
    : [];
  const picked = linked
    .flatMap((slug) => named.find((p) => p.slug === slug) ?? [])
    .slice(0, take);
  if (picked.length === take || !categories.length) return labelled(picked);

  // One of each sub-category, the best first
  const lists = await Promise.all(
    categories.map(async (slug) => {
      const rows = await variedRows(withPhoto(inCategory(slug)), "category", {
        take: picked.length + take * categories.length,
      });
      return rows.map(toCard);
    }),
  );
  const usedCategories = new Set(picked.map((p) => p.category.slug));
  let added = true;
  while (added && picked.length < take) {
    added = false;
    for (const list of lists) {
      const next = list.find((p) => !usedCategories.has(p.category.slug));
      if (!next || picked.length === take) continue;
      usedCategories.add(next.category.slug);
      picked.push(next);
      added = true;
    }
  }
  return labelled(picked);
}

/** A few instruments of one type with photos, each from a different brand if possible. */
export async function getCategoryPicks(
  top: string,
  sub: string,
  take = 3,
): Promise<ProductCard[]> {
  "use cache: remote";
  cacheLife("max");
  cacheTag(label.catalog, label.counts(top));

  const rows = await variedRows(withPhoto(filedIn(top, sub)), "brand", {
    take,
    fitting: true,
  });
  return labelled(rows.map(toCard));
}

/**
 * Priced, in-stock instruments for the "Ready to ship" shelf, one of each kind before a
 * second of any, so it isn't a row of look-alikes.
 */
export async function getReadyToShip(take = 8): Promise<ProductCard[]> {
  "use cache: remote";
  cacheLife("max");
  cacheTag(label.catalog, label.featured);

  const rows = await variedRows(READY, "category", { take });
  return labelled(rows.map(toCard));
}

/* ---------------------------------------------------------------- numbers */

export async function getCatalogStats() {
  "use cache: remote";
  cacheLife("max");
  cacheTag(label.catalog, label.stats);

  const [products, brands, categories] = await Promise.all([
    prisma.product.count({ where: { status: "ACTIVE" } }),
    readBrandNames(),
    readDirectory(),
  ]);
  return { products, brands: brands.length, categories: categories.length };
}
