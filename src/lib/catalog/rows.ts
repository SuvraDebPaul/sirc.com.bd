// src/lib/catalog/rows.ts
// The storefront's slim queries. The database plan counts every byte sent, so a list asks for
// flat rows with just what a card shows, in one query, and picks and counts are worked out in
// the database instead of loading the products to do it here.
import "server-only";
import { Prisma } from "@db/client";
import { categoryIconName } from "@/config/category-icons";
import { shownProduct } from "@/lib/catalog/naming";
import { webUrl } from "@/lib/images/cloudinary-url";
import { prisma } from "@/lib/prisma";
import type { PriceMode, ProductCard, Ref, StockStatus } from "./types";

const { sql } = Prisma;

export type CardRow = {
  slug: string;
  name: string;
  model: string | null;
  priceMode: PriceMode;
  price: number | null;
  compareAtPrice: number | null;
  stockStatus: StockStatus;
  isFeatured: boolean;
  brand: string | null;
  brandSlug: string | null;
  category: string;
  categorySlug: string;
  topSlug: string;
  image: string | null;
};

/** p = product, c = its category, t = the main category above that, b = brand. */
const FROM = sql`
  products p
  JOIN categories c ON c.id = p."categoryId"
  LEFT JOIN categories t ON t.id = c."parentId"
  LEFT JOIN brands b ON b.id = p."brandId"`;

const FIRST_PHOTO = sql`(
  SELECT i.url FROM product_images i
  WHERE i."productId" = p.id ORDER BY i."sortOrder" LIMIT 1)`;

const COLUMNS = sql`
  p.slug, p.name, p.model, p."priceMode"::text AS "priceMode", p.price,
  p."compareAtPrice", p."stockStatus"::text AS "stockStatus", p."isFeatured",
  b.name AS brand, b.slug AS "brandSlug", c.name AS category, c.slug AS "categorySlug",
  coalesce(t.slug, c.slug) AS "topSlug", ${FIRST_PHOTO} AS image`;

/** Default "Recommended" order: featured, then in stock, then priced, then A–Z. */
const RECOMMENDED = sql`
  p."isFeatured" DESC,
  CASE p."stockStatus" WHEN 'IN_STOCK' THEN 0 WHEN 'ON_ORDER' THEN 1 ELSE 2 END,
  p."priceMode" = 'FIXED' DESC, lower(p.name), p.slug`;

/** Parts and add-ons: poor stand-ins for a whole category. */
const ACCESSORY =
  "\\m(probe|sensor|adapter|lead|cable|case|kit|software|battery pack|charger|holder|fixture|mirror|insert|accessor)";

/**
 * How well a product stands for its category: words shared with the category's name count
 * for it, being an accessory counts against it.
 */
const FIT = sql`(
  (SELECT count(*) FROM regexp_split_to_table(lower(c.name), '[^a-z]+') w
    WHERE length(w) > 3 AND strpos(lower(p.name), regexp_replace(w, 's$', '')) > 0)
  - CASE WHEN p.name ~* ${ACCESSORY} AND c.name !~* ${ACCESSORY} THEN 2 ELSE 0 END)`;

export const toCard = (p: CardRow): ProductCard => {
  const brand =
    p.brand && p.brandSlug ? { name: p.brand, slug: p.brandSlug } : null;
  return {
    slug: p.slug,
    name: shownProduct({ name: p.name, model: p.model, brand }),
    brand,
    category: { name: p.category, slug: p.categorySlug },
    topSlug: p.topSlug,
    priceMode: p.priceMode,
    price: p.price,
    compareAtPrice: p.compareAtPrice,
    stockStatus: p.stockStatus,
    image: p.image ? webUrl(p.image) : null,
  };
};

/* ------------------------------------------------------- which products */

const HAS_PHOTO = sql`EXISTS (
  SELECT 1 FROM product_images i WHERE i."productId" = p.id)`;

export const withPhoto = (where: Prisma.Sql) => sql`${where} AND ${HAS_PHOTO}`;

/** In a category, or in one of its sub-categories. */
export const inCategory = (slug: string) =>
  sql`(c.slug = ${slug} OR t.slug = ${slug})`;

/** Filed directly in a main category (no `sub`) or in a sub-category. */
export const filedIn = (top: string, sub: string | null) =>
  sub
    ? sql`c.slug = ${sub} AND t.slug = ${top}`
    : sql`c.slug = ${top} AND c."parentId" IS NULL`;

export const ofBrand = (slug: string) => sql`b.slug = ${slug}`;

export const withSlugs = (slugs: string[]) => sql`p.slug = ANY(${slugs})`;

export const EVERY_PRODUCT = sql`true`;

/** Priced and on the shelf. */
export const READY = sql`p."priceMode" = 'FIXED' AND p."stockStatus" = 'IN_STOCK'`;

/* ----------------------------------------------------------------- cards */

/** Active products as cards, in no order. */
export const cardRows = (where: Prisma.Sql) =>
  prisma.$queryRaw<CardRow[]>`
    SELECT ${COLUMNS} FROM ${FROM} WHERE p.status = 'ACTIVE' AND ${where}`;

/** A main category's products with what a search looks through. */
export const searchRows = (top: string) =>
  prisma.$queryRaw<(CardRow & { sku: string | null; top: string | null })[]>`
    SELECT ${COLUMNS}, p.sku, t.name AS top FROM ${FROM}
    WHERE p.status = 'ACTIVE' AND c."isActive" AND ${inCategory(top)}`;

/**
 * The first few in the recommended order, one of each group before a second of any, so they
 * aren't a row of look-alikes. `fitting` puts those that stand for their category first.
 */
export function variedRows(
  where: Prisma.Sql,
  group: "brand" | "category",
  { take, fitting = false }: { take: number; fitting?: boolean },
) {
  const by = group === "brand" ? sql`p."brandId"` : sql`p."categoryId"`;
  const order = fitting ? sql`${FIT} DESC, ${RECOMMENDED}` : RECOMMENDED;
  return prisma.$queryRaw<CardRow[]>`
    SELECT ${COLUMNS} FROM (
      SELECT p.*, row_number() OVER (PARTITION BY ${by} ORDER BY ${order}) AS turn
      FROM ${FROM} WHERE p.status = 'ACTIVE' AND ${where}
    ) p
    JOIN categories c ON c.id = p."categoryId"
    LEFT JOIN categories t ON t.id = c."parentId"
    LEFT JOIN brands b ON b.id = p."brandId"
    ORDER BY p.turn > 1, ${order} LIMIT ${take}`;
}

/** The photo of the product that stands best for a category or brand. */
const bestPhoto = (where: Prisma.Sql) => sql`(
  SELECT ${FIRST_PHOTO} FROM ${FROM}
  WHERE p.status = 'ACTIVE' AND ${withPhoto(where)}
  ORDER BY ${FIT} DESC, ${RECOMMENDED} LIMIT 1)`;

const photoUrl = (url: string | null) => (url ? webUrl(url) : null);

/* ------------------------------------------------------------- categories */

/** Main categories with products, in menu order, and their sub-categories with products. */
export type Directory = (Ref & {
  /** Icon name: picked in the back office, else the built-in or generic one. */
  icon: string;
  children: Ref[];
})[];

export async function readDirectory(): Promise<Directory> {
  const rows = await prisma.$queryRaw<
    (Ref & { icon: string | null; top: string | null; filled: boolean })[]
  >`
    SELECT x.name, x.slug, x.icon, up.slug AS top, EXISTS (
      SELECT 1 FROM products p
      WHERE p."categoryId" = x.id AND p.status = 'ACTIVE') AS filled
    FROM categories x LEFT JOIN categories up ON up.id = x."parentId"
    WHERE x."isActive" ORDER BY x."sortOrder", x.name`;
  return rows
    .filter((r) => !r.top)
    .map((r) => ({
      name: r.name,
      slug: r.slug,
      icon: categoryIconName(r.slug, r.icon) ?? "Boxes",
      children: rows
        .filter((c) => c.top === r.slug && c.filled)
        .map(({ name, slug }) => ({ name, slug })),
      filled: r.filled,
    }))
    .filter((r) => r.filled || r.children.length)
    .map(({ filled: _, ...r }) => r);
}

/** A main category (first) and its sub-categories: products in each, and a photo. */
export async function readCategory(top: string) {
  const rows = await prisma.$queryRaw<
    (Ref & {
      description: string | null;
      main: boolean;
      count: number;
      photo: string | null;
    })[]
  >`
    SELECT x.name, x.slug, x."parentId" IS NULL AS main,
      CASE WHEN x."parentId" IS NULL THEN x.description END AS description,
      (SELECT count(*)::int FROM products p
        WHERE p."categoryId" = x.id AND p.status = 'ACTIVE') AS count,
      ${bestPhoto(sql`p."categoryId" = x.id`)} AS photo
    FROM categories x LEFT JOIN categories up ON up.id = x."parentId"
    WHERE x."isActive"
      AND ((x.slug = ${top} AND x."parentId" IS NULL) OR (up.slug = ${top} AND up."isActive"))
    ORDER BY main DESC, x."sortOrder", x.name`;
  return rows.map((r) => ({ ...r, photo: photoUrl(r.photo) }));
}

/** The brands with the most products in each main category (`top` is its slug). */
export const readTopBrands = (take: number) =>
  prisma.$queryRaw<(Ref & { top: string; logo: string | null })[]>`
    SELECT n.top, n.name, n.slug, n.logo FROM (
      SELECT coalesce(t.slug, c.slug) AS top, b.name, b.slug, b."logoUrl" AS logo,
        row_number() OVER (
          PARTITION BY coalesce(t.slug, c.slug) ORDER BY count(*) DESC, b.name) AS place
      FROM ${FROM} WHERE p.status = 'ACTIVE' AND b."isActive" AND c."isActive"
      GROUP BY 1, b.id
    ) n WHERE n.place <= ${take} ORDER BY n.top, n.place`;

/* ----------------------------------------------------------------- brands */

/** Brands with products, those with the most first. */
export const readBrandNames = () =>
  prisma.$queryRaw<Ref[]>`
    SELECT b.name, b.slug FROM brands b
    JOIN products p ON p."brandId" = b.id AND p.status = 'ACTIVE'
    WHERE b."isActive" GROUP BY b.id ORDER BY count(*) DESC, b.name`;

/** Brands (or one of them) with products: how many, the logo and a photo. */
export async function readBrands(only?: string) {
  const rows = await prisma.$queryRaw<
    (Ref & { logo: string | null; count: number; photo: string | null })[]
  >`
    SELECT x.name, x.slug, x."logoUrl" AS logo, n.count,
      ${bestPhoto(sql`p."brandId" = x.id`)} AS photo
    FROM brands x JOIN LATERAL (
      SELECT count(*)::int AS count FROM products p
      WHERE p."brandId" = x.id AND p.status = 'ACTIVE') n ON n.count > 0
    WHERE x."isActive" ${only ? sql`AND x.slug = ${only}` : Prisma.empty}
    ORDER BY n.count DESC, x.name`;
  return rows.map((r) => ({ ...r, photo: photoUrl(r.photo) }));
}

/* ---------------------------------------------------------------- sitemap */

/** Every product's address, what lists it's on, and when it last changed. */
export const readProductPages = () =>
  prisma.$queryRaw<
    {
      slug: string;
      updatedAt: Date;
      brand: string | null;
      category: string;
      top: string | null;
      image: string | null;
    }[]
  >`
    SELECT p.slug, date_trunc('second', p."updatedAt") AS "updatedAt", b.slug AS brand,
      c.slug AS category, t.slug AS top, ${FIRST_PHOTO} AS image
    FROM ${FROM} WHERE p.status = 'ACTIVE' ORDER BY p.slug`;
