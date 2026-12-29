// src/lib/catalog/product-page.ts
// Everything a product's own page reads from the catalogue. There are ~2,150 of these pages,
// so they carry only precise labels: see labels.ts before reading anything else on them.
import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { PHASE_PRODUCTION_BUILD } from "next/constants";
import { caps, shownName, shownProduct, shownText } from "@/lib/catalog/naming";
import { webUrl } from "@/lib/images/cloudinary-url";
import { prisma } from "@/lib/prisma";
import { label } from "./labels";
import { cardRows, EVERY_PRODUCT, toCard, withSlugs } from "./rows";
import type {
  ProductCard,
  ProductDetail,
  ProductDocument,
  SpecRow,
} from "./types";

/* ------------------------------------------------------------- the product */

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

const readDetails = (slug?: string) =>
  prisma.product.findMany({
    where: { status: "ACTIVE", slug },
    select: {
      slug: true,
      name: true,
      model: true,
      priceMode: true,
      price: true,
      compareAtPrice: true,
      stockStatus: true,
      isFeatured: true,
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
      categoryId: true,
      brandId: true,
      brand: { select: { name: true, slug: true, isActive: true } },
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

/**
 * Reads one row by its slug. Publishing the website makes every product page, and asking for
 * the products one by one would be thousands of round trips: the build asks for all of them
 * once.
 */
function reader<Row extends { slug: string }>(
  read: (slug?: string) => Promise<Row[]>,
) {
  let every: Promise<Map<string, Row>> | undefined;
  return async (slug: string) => {
    if (process.env.NEXT_PHASE !== PHASE_PRODUCTION_BUILD)
      return (await read(slug))[0];
    every ??= read().then((rows) => new Map(rows.map((r) => [r.slug, r])));
    return (await every).get(slug);
  };
}
const readDetail = reader(readDetails);
const readCard = reader((slug) =>
  cardRows(slug ? withSlugs([slug]) : EVERY_PRODUCT),
);

/** Addresses only ever have these; anything else isn't worth asking the database for. */
const ADDRESS = /^[a-z0-9-]{1,150}$/;

export const getProduct = async (slug: string) =>
  ADDRESS.test(slug) ? readProduct(slug) : null;

async function readProduct(slug: string): Promise<ProductDetail | null> {
  "use cache: remote";
  cacheLife("max");
  cacheTag(label.product(slug));

  const p = await readDetail(slug);
  if (!p) return null;
  const { parent } = p.category;
  cacheTag(
    label.ofCategory(p.category.slug),
    ...(parent ? [label.ofCategory(parent.slug)] : []),
    ...(p.brand ? [label.ofBrand(p.brand.slug)] : []),
  );
  const category = { name: p.category.name, slug: p.category.slug };
  return {
    slug: p.slug,
    name: shownProduct(p),
    brand: p.brand && { name: p.brand.name, slug: p.brand.slug },
    brandHidden: p.brand ? !p.brand.isActive : false,
    category,
    topSlug: parent?.slug ?? category.slug,
    place: { category: p.categoryId, brand: p.brandId },
    priceMode: p.priceMode,
    price: p.price,
    compareAtPrice: p.compareAtPrice,
    stockStatus: p.stockStatus,
    image: p.images[0] ? webUrl(p.images[0].url) : null,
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
    trail: parent ? [parent, category] : [category],
  };
}

/** Every product page, made when the website is published. */
export async function getProductSlugs() {
  const rows = await prisma.product.findMany({
    where: { status: "ACTIVE" },
    select: { slug: true },
    orderBy: { slug: "asc" },
  });
  return rows.map((r) => r.slug);
}

/* ------------------------------------------------------ related instruments */

/** One product as a card, or null when it's no longer on the website. */
async function getCard(slug: string): Promise<ProductCard | null> {
  "use cache: remote";
  cacheLife("max");
  cacheTag(label.card(slug));

  const row = await readCard(slug);
  if (!row) return null;
  cacheTag(label.ofCategory(row.categorySlug));
  if (row.brandSlug) cacheTag(label.ofBrand(row.brandSlug));
  return toCard(row);
}

/** The products of a main category in a fixed order, those of one type and brand together. */
type Shelf = { category: string; brand: string | null; slugs: string[] }[];

/**
 * Who stands next to whom. Not refreshed when a product changes: its card is, and one that's
 * gone is skipped. A new product finds its own neighbours at once, and stands next to the
 * others from the next time the website is published (at once in a small category).
 */
async function getShelf(top: string): Promise<Shelf> {
  "use cache: remote";
  cacheLife("max");
  cacheTag(label.shelf(top));

  const rows = await prisma.product.findMany({
    where: {
      status: "ACTIVE",
      OR: [
        { category: { slug: top } },
        { category: { parent: { slug: top } } },
      ],
    },
    select: { slug: true, categoryId: true, brandId: true },
    orderBy: [
      { isFeatured: "desc" },
      { priceMode: "asc" },
      { stockStatus: "asc" },
      { name: "asc" },
      { slug: "asc" },
    ],
  });
  return Map.groupBy(rows, (r) => `${r.categoryId} ${r.brandId}`)
    .values()
    .map((group) => ({
      category: group[0].categoryId,
      brand: group[0].brandId,
      slugs: group.map((r) => r.slug),
    }))
    .toArray();
}

/**
 * The next few on the shelf: same type and brand, then same type, then same main category.
 * Taking the next ones (and starting again at the front) puts every product on only a few
 * others' pages, so a new price makes a handful of pages again instead of hundreds.
 */
export async function getRelatedProducts(
  product: Pick<ProductDetail, "slug" | "topSlug" | "place">,
  take = 4,
): Promise<ProductCard[]> {
  const { category, brand } = product.place;
  const shelf = (await getShelf(product.topSlug)).flatMap((group) => {
    const far = group.category !== category ? 2 : group.brand !== brand ? 1 : 0;
    return group.slugs.map((slug) => ({ slug, far }));
  });
  const at = shelf.findIndex((p) => p.slug === product.slug);
  const others = [...shelf.slice(at + 1), ...shelf.slice(0, Math.max(at, 0))]
    .toSorted((a, b) => a.far - b.far)
    .map((p) => p.slug);

  const found: ProductCard[] = [];
  // Rarely more than one round: only when some are no longer on the website
  while (found.length < take && others.length) {
    const cards = await Promise.all(
      others.splice(0, take - found.length).map(getCard),
    );
    found.push(...cards.filter((c) => c !== null));
  }
  return found;
}
