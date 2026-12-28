// src/lib/catalog/data.ts
// Every storefront read goes through these functions.
//
// Each one is `'use cache: remote'` with cacheLife("max"): the result is computed once and
// then kept in the host's shared cache, so a visitor never touches Postgres. Plain
// `'use cache'` only lives in one server's memory: on Vercel, drawing a page that isn't
// saved yet would read the catalogue from the database again. When products change, the
// admin calls updateTag("catalog") (or a narrower tag) and only the affected pages re-render.
//
// The database plan has a monthly transfer limit, so reads stay small: to show a few
// products out of many, rank slim rows first (rankSelect) and fetch only the chosen ones.
import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { caps, shownName, shownProduct, shownText } from "@/lib/catalog/naming";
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
  model: true,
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
  model: string | null;
  priceMode: ProductCard["priceMode"];
  price: number | null;
  compareAtPrice: number | null;
  stockStatus: StockStatus;
  isFeatured: boolean;
  brand: Ref | null;
  category: Ref & { parent: { slug: string } | null };
  images: { url: string }[];
};

/**
 * Photo links may hold signs like "™" (names copied from makers' sites). Written as %-codes:
 * a preloaded photo's link travels in a page header, which only takes plain characters.
 */
export const webUrl = (url: string) =>
  url.replace(/[^\x20-\x7e]+/g, (signs) => encodeURIComponent(signs));

const toCard = (p: CardRow): ProductCard => ({
  slug: p.slug,
  name: shownProduct(p),
  brand: p.brand,
  category: { name: p.category.name, slug: p.category.slug },
  topSlug: p.category.parent?.slug ?? p.category.slug,
  priceMode: p.priceMode,
  price: p.price,
  compareAtPrice: p.compareAtPrice,
  stockStatus: p.stockStatus,
  image: p.images[0] ? webUrl(p.images[0].url) : null,
});

const stockRank: Record<StockStatus, number> = {
  IN_STOCK: 0,
  ON_ORDER: 1,
  OUT_OF_STOCK: 2,
};

/** Just enough to put products in order without loading what a card shows. */
const rankSelect = {
  id: true,
  name: true,
  priceMode: true,
  stockStatus: true,
  isFeatured: true,
  categoryId: true,
  brandId: true,
} as const;

type Ranked = Pick<
  CardRow,
  "name" | "priceMode" | "stockStatus" | "isFeatured"
>;
type RankRow = Ranked & {
  id: string;
  categoryId: string;
  brandId: string | null;
};

/** Default "Recommended" order: featured, then in stock, then priced, then A–Z. */
const recommended = (a: Ranked, b: Ranked) =>
  Number(b.isFeatured) - Number(a.isFeatured) ||
  stockRank[a.stockStatus] - stockRank[b.stockStatus] ||
  Number(b.priceMode === "FIXED") - Number(a.priceMode === "FIXED") ||
  a.name.localeCompare(b.name);

const listCards = async (where: object) => {
  const rows = (await prisma.product.findMany({
    where: { ...ACTIVE, ...where },
    select: cardSelect,
  })) as CardRow[];
  return rows.sort(recommended).map(toCard);
};

/** Slim rows in the recommended order. */
const rankRows = async (where: object): Promise<RankRow[]> => {
  const rows: RankRow[] = await prisma.product.findMany({
    where: { ...ACTIVE, ...where },
    select: rankSelect,
  });
  return rows.sort(recommended);
};

/** Cards for the chosen products, in the order given. */
const cardsFor = async (chosen: RankRow[]): Promise<ProductCard[]> => {
  if (!chosen.length) return [];
  const rows = (await prisma.product.findMany({
    where: { id: { in: chosen.map((p) => p.id) } },
    select: { ...cardSelect, id: true },
  })) as (CardRow & { id: string })[];
  const byId = new Map(rows.map((p) => [p.id, p]));
  return chosen.flatMap((c) => {
    const row = byId.get(c.id);
    return row ? [toCard(row)] : [];
  });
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

/* ------------------------------------------------ photos for tiles */

/** Parts and add-ons: poor stand-ins for a whole category. */
const ACCESSORY =
  /\b(probe|sensor|adapter|lead|cable|case|kit|software|battery pack|charger|holder|fixture|mirror|insert|accessor)/i;

/**
 * How well a product stands for its category: words shared with the category's name count
 * for it, being an accessory counts against it.
 */
const standsFor = (product: string, category: string) => {
  const name = product.toLowerCase();
  const words = category
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((w) => w.length > 3)
    .map((w) => w.replace(/s$/, ""));
  const shared = words.filter((w) => name.includes(w)).length;
  return (
    shared - (ACCESSORY.test(product) && !ACCESSORY.test(category) ? 2 : 0)
  );
};

/** One product photo per category and per brand, for the picture tiles. */
export async function getTilePhotos(): Promise<{
  category: Record<string, string>;
  brand: Record<string, string>;
}> {
  "use cache: remote";
  cacheLife("max");
  cacheTag("catalog");

  const [rows, categories] = await Promise.all([
    rankRows({ images: { some: {} } }),
    prisma.category.findMany({ select: { id: true, name: true } }),
  ]);
  const nameOf = new Map(categories.map((c) => [c.id, c.name]));

  // The best-fitting product for each category and brand (rows are in recommended order
  // and the sort keeps it for equal fits)
  const forCategory = new Map<string, string>();
  const forBrand = new Map<string, string>();
  const ranked = rows
    .map((p) => ({
      p,
      fit: standsFor(p.name, nameOf.get(p.categoryId) ?? ""),
    }))
    .sort((a, b) => b.fit - a.fit);
  for (const { p } of ranked) {
    if (!forCategory.has(p.categoryId)) forCategory.set(p.categoryId, p.id);
    if (p.brandId && !forBrand.has(p.brandId)) forBrand.set(p.brandId, p.id);
  }

  // Then only those products' photos
  const photos = await prisma.productImage.findMany({
    where: {
      productId: { in: [...forCategory.values(), ...forBrand.values()] },
    },
    select: { productId: true, url: true },
    orderBy: { sortOrder: "asc" },
  });
  const photoOf = new Map<string, string>();
  for (const { productId, url } of photos)
    if (!photoOf.has(productId)) photoOf.set(productId, webUrl(url));

  const urls = (chosen: Map<string, string>) =>
    Object.fromEntries(
      [...chosen].flatMap(([key, id]) => {
        const url = photoOf.get(id);
        return url ? [[key, url]] : [];
      }),
    );
  const category: Record<string, string> = urls(forCategory);
  const brand: Record<string, string> = urls(forBrand);
  return { category, brand };
}

/* ------------------------------------------------------------- categories */

/** Top-level categories with their sub-categories and live product counts. */
export async function getCategoryTree(): Promise<CategoryNode[]> {
  "use cache: remote";
  cacheLife("max");
  cacheTag("catalog", "categories");

  const [categories, counts, photos] = await Promise.all([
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
    getTilePhotos(),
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
          photo: photos.category[c.id] ?? null,
        }))
        .filter((c) => c.count > 0);
      return {
        name: top.name,
        slug: top.slug,
        description: top.description,
        children,
        photo:
          photos.category[top.id] ??
          children.find((c) => c.photo)?.photo ??
          null,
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
  sub: CategoryNode["children"][number] | null;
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
  "use cache: remote";
  cacheLife("max");
  cacheTag("catalog", `category:${slug}`);

  const where = subSlug
    ? { category: { slug: subSlug, parent: { slug } } }
    : { OR: [{ category: { slug } }, { category: { parent: { slug } } }] };
  return listCards(where);
}

/* ---------------------------------------------------------------- brands */

export async function getBrands(): Promise<BrandSummary[]> {
  "use cache: remote";
  cacheLife("max");
  cacheTag("catalog", "brands");

  const [brands, photos] = await Promise.all([
    prisma.brand.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        slug: true,
        logoUrl: true,
        _count: { select: { products: { where: ACTIVE } } },
      },
    }),
    getTilePhotos(),
  ]);
  return brands
    .map((b) => ({
      name: b.name,
      slug: b.slug,
      logo: b.logoUrl,
      count: b._count.products,
      photo: photos.brand[b.id] ?? null,
    }))
    .filter((b) => b.count > 0)
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

export async function getBrand(slug: string) {
  const brands = await getBrands();
  return brands.find((b) => b.slug === slug) ?? null;
}

export async function getBrandProducts(slug: string): Promise<ProductCard[]> {
  "use cache: remote";
  cacheLife("max");
  cacheTag("catalog", `brand:${slug}`);

  return listCards({ brand: { slug } });
}

/* -------------------------------------------------------------- products */

export async function getProduct(slug: string): Promise<ProductDetail | null> {
  "use cache: remote";
  cacheLife("max");
  cacheTag("catalog", `product:${slug}`);

  const p = await prisma.product.findFirst({
    where: { ...ACTIVE, slug },
    select: {
      ...cardSelect,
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
    model: p.model && caps(p.model),
    sku: p.sku,
    summary: p.summary,
    description: p.description,
    specs: toSpecs(p.specs),
    features: p.features,
    includes: p.includes.map((i) => shownText(i, [shownProduct(p)])),
    // The source sometimes repeats the box contents as "accessories"; show each item once
    accessories: p.accessories.filter((a) => !p.includes.includes(a)),
    documents: toDocuments(p.documents),
    warrantyMonths: p.warrantyMonths,
    countryOfOrigin: p.countryOfOrigin,
    images: p.images.map((img) => ({
      url: webUrl(img.url),
      alt: shownName(img.alt ?? p.name, p.brand?.name, p.model),
    })),
    trail: parent
      ? [parent, { name: p.category.name, slug: p.category.slug }]
      : [{ name: p.category.name, slug: p.category.slug }],
  };
}

/** Everything filed directly in one category; shared by all of its product pages. */
async function getShelf(slug: string, topSlug: string): Promise<ProductCard[]> {
  "use cache: remote";
  cacheLife("max");
  cacheTag("catalog", `category:${topSlug}`);

  return listCards({ category: { slug } });
}

/** The first few products of a top category's sub-categories. */
async function getTopPicks(
  topSlug: string,
  take: number,
): Promise<ProductCard[]> {
  "use cache: remote";
  cacheLife("max");
  cacheTag("catalog", `category:${topSlug}`);

  const rows = await rankRows({ category: { parent: { slug: topSlug } } });
  return cardsFor(rows.slice(0, take));
}

/** Same sub-category first (same brand preferred), topped up from the parent category. */
export async function getRelatedProducts(
  product: Pick<ProductCard, "slug" | "category" | "topSlug" | "brand">,
  take = 4,
): Promise<ProductCard[]> {
  const others = (list: ProductCard[]) =>
    list.filter((p) => p.slug !== product.slug);

  const sameSub = others(
    await getShelf(product.category.slug, product.topSlug),
  );
  const brand = product.brand?.slug;
  sameSub.sort(
    (a, b) => Number(b.brand?.slug === brand) - Number(a.brand?.slug === brand),
  );
  if (sameSub.length >= take || product.topSlug === product.category.slug) {
    return sameSub.slice(0, take);
  }
  // One extra, in case the product itself is among them
  const more = others(await getTopPicks(product.topSlug, take * 2 + 1)).slice(
    0,
    take * 2,
  );
  const seen = new Set(sameSub.map((p) => p.slug));
  return [...sameSub, ...more.filter((p) => !seen.has(p.slug))].slice(0, take);
}

/** The first product with a photo in each sub-category (or in the category itself). */
async function getShowcase(slug: string): Promise<ProductCard[]> {
  "use cache: remote";
  cacheLife("max");
  cacheTag("catalog");

  const rows = await rankRows({
    OR: [{ category: { slug } }, { category: { parent: { slug } } }],
    images: { some: {} },
  });
  const seen = new Set<string>();
  return cardsFor(
    rows.filter((p) => !seen.has(p.categoryId) && seen.add(p.categoryId)),
  );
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
  cacheTag("catalog");

  const named = linked.length
    ? await listCards({ slug: { in: linked }, images: { some: {} } })
    : [];
  const picked = linked
    .flatMap((slug) => named.find((p) => p.slug === slug) ?? [])
    .slice(0, take);
  if (picked.length === take || !categories.length) return picked;

  const lists = await Promise.all(categories.map(getShowcase));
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
  return picked;
}

/** A few instruments of one type with photos, each from a different brand if possible. */
export async function getCategoryPicks(
  top: string,
  sub: string,
  take = 3,
): Promise<ProductCard[]> {
  "use cache: remote";
  cacheLife("max");
  cacheTag("catalog", `category:${top}`);

  const [rows, category] = await Promise.all([
    rankRows({
      category: { slug: sub, parent: { slug: top } },
      images: { some: {} },
    }),
    prisma.category.findUnique({
      where: { slug: sub },
      select: { name: true },
    }),
  ]);
  const list = rows
    .map((p) => ({ p, fit: standsFor(p.name, category?.name ?? "") }))
    // Stable: the recommended order stays within the same fit
    .sort((a, b) => b.fit - a.fit)
    .map((x) => x.p);
  const brands = new Set<string>();
  const first = list.filter((p) => {
    const brand = p.brandId ?? "";
    return !brands.has(brand) && brands.add(brand);
  });
  return cardsFor(
    [...first, ...list.filter((p) => !first.includes(p))].slice(0, take),
  );
}

/** Priced, in-stock instruments for the "Ready to ship" shelf. */
export async function getReadyToShip(take = 8): Promise<ProductCard[]> {
  "use cache: remote";
  cacheLife("max");
  cacheTag("catalog", "featured");

  const rows = await rankRows({ priceMode: "FIXED", stockStatus: "IN_STOCK" });
  return cardsFor(rows.slice(0, take));
}

export async function getCatalogStats() {
  "use cache: remote";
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
  "use cache: remote";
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
