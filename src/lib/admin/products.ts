// src/lib/admin/products.ts
// Back-office reads for products. Each checks the session itself.
import "server-only";
import { requireStaff } from "@/lib/auth/session";
import { caps, shownProduct } from "@/lib/catalog/naming";
import { prisma } from "@/lib/prisma";
import type { Prisma, ProductStatus } from "../../../generated/prisma/client";
import { productStatuses } from "./labels";
import { productTextWhere } from "./product-search";
import { PAGE_SIZE } from "./queries";

type ListParams = {
  status?: string;
  q?: string;
  category?: string;
  brand?: string;
  show?: string;
  need?: string;
  sort?: string;
  page?: string;
};

type View = { label: string; where: Prisma.ProductWhereInput };

/** The price and availability filters. */
export const PRODUCT_SHOWS = {
  priced: { label: "With a price", where: { priceMode: "FIXED" } },
  request: { label: "Price on request", where: { priceMode: "QUOTE" } },
  in: { label: "In stock", where: { stockStatus: "IN_STOCK" } },
  order: { label: "On order", where: { stockStatus: "ON_ORDER" } },
  out: { label: "Out of stock", where: { stockStatus: "OUT_OF_STOCK" } },
} satisfies Record<string, View>;

const blank = (field: "model" | "countryOfOrigin") => ({
  OR: [{ [field]: null }, { [field]: "" }],
});

/** What a product can be missing. Archived ones are left out: nobody has to finish those. */
export const PRODUCT_NEEDS = {
  photos: { label: "Without any photo", where: { images: { none: {} } } },
  // Photos linked from another website can disappear, and don't print on quotations
  upload: {
    label: "Without your own photo",
    where: {
      images: { none: { url: { startsWith: "https://res.cloudinary.com/" } } },
    },
  },
  brand: { label: "Without a brand", where: { brandId: null } },
  model: { label: "Without a model number", where: blank("model") },
  country: {
    label: "Without a country of origin",
    where: blank("countryOfOrigin"),
  },
  warranty: {
    label: "Without a warranty period",
    where: { warrantyMonths: null },
  },
} satisfies Record<string, View>;

/** The first is the usual order. */
export const PRODUCT_SORTS = {
  changed: { label: "Last changed first", by: { updatedAt: "desc" } },
  name: { label: "By name", by: { name: "asc" } },
  quoted: {
    label: "Most quoted first",
    by: { quotationItems: { _count: "desc" } },
  },
  price: {
    label: "Highest price first",
    by: { price: { sort: "desc", nulls: "last" } },
  },
} satisfies Record<
  string,
  { label: string; by: Prisma.ProductOrderByWithRelationInput }
>;

export type ProductShow = keyof typeof PRODUCT_SHOWS;
export type ProductNeed = keyof typeof PRODUCT_NEEDS;
export type ProductSort = keyof typeof PRODUCT_SORTS;

const keyIn = <T extends object>(o: T, v: string | undefined) =>
  v && Object.hasOwn(o, v) ? (v as keyof T) : undefined;

const needWhere = (need: ProductNeed): Prisma.ProductWhereInput => ({
  AND: [PRODUCT_NEEDS[need].where, { status: { not: "ARCHIVED" } }],
});

/** The figures above the products list. */
export async function getProductFigures() {
  await requireStaff();
  const [groups, noPhoto, noUpload, noCountry] = await Promise.all([
    prisma.product.groupBy({
      by: ["status", "priceMode", "stockStatus"],
      _count: true,
    }),
    prisma.product.count({ where: needWhere("photos") }),
    prisma.product.count({ where: needWhere("upload") }),
    prisma.product.count({ where: needWhere("country") }),
  ]);
  const count = (match: Partial<Omit<(typeof groups)[number], "_count">>) =>
    groups
      .filter((g) =>
        Object.entries(match).every(([k, v]) => g[k as keyof typeof g] === v),
      )
      .reduce((n, g) => n + g._count, 0);
  return {
    counts: {
      ACTIVE: count({ status: "ACTIVE" }),
      DRAFT: count({ status: "DRAFT" }),
      ARCHIVED: count({ status: "ARCHIVED" }),
    } satisfies Record<ProductStatus, number>,
    priced: count({ status: "ACTIVE", priceMode: "FIXED" }),
    out: count({ status: "ACTIVE", stockStatus: "OUT_OF_STOCK" }),
    noPhoto,
    noUpload,
    noCountry,
  };
}

/** The list's tab, filters and search as a query, for the page and the Excel export. */
function readFilters(params: ListParams) {
  const status = productStatuses.find((s) => s === params.status);
  const show = keyIn(PRODUCT_SHOWS, params.show);
  const need = keyIn(PRODUCT_NEEDS, params.need);
  const sort = keyIn(PRODUCT_SORTS, params.sort) ?? "changed";
  const term = params.q?.trim().slice(0, 100);
  // In AND, as several of them use OR
  const where: Prisma.ProductWhereInput = {
    AND: [
      status ? { status } : {},
      params.category
        ? {
            OR: [
              { categoryId: params.category },
              { category: { parentId: params.category } },
            ],
          }
        : {},
      params.brand ? { brandId: params.brand } : {},
      show ? PRODUCT_SHOWS[show].where : {},
      need ? needWhere(need) : {},
      term ? productTextWhere(term) : {},
    ],
  };
  // The id keeps pages from overlapping when many are equal
  const orderBy = [PRODUCT_SORTS[sort].by, { id: "desc" as const }];
  return { status, show, need, sort, where, orderBy };
}

export async function listProducts(params: ListParams) {
  await requireStaff();
  const { status, show, need, sort, where, orderBy } = readFilters(params);
  const page = Math.max(
    1,
    Math.min(1000, Number.parseInt(params.page ?? "1", 10) || 1),
  );

  const [rows, total] = await Promise.all([
    prisma.product.findMany({
      where,
      orderBy,
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        name: true,
        slug: true,
        model: true,
        sku: true,
        status: true,
        priceMode: true,
        price: true,
        compareAtPrice: true,
        stockStatus: true,
        updatedAt: true,
        brand: { select: { name: true } },
        category: { select: { name: true } },
        images: {
          select: { url: true },
          orderBy: { sortOrder: "asc" },
          take: 1,
        },
        _count: {
          select: {
            quotationItems: true,
            invoiceItems: {
              where: { invoice: { status: { notIn: ["DRAFT", "VOID"] } } },
            },
          },
        },
      },
    }),
    prisma.product.count({ where }),
  ]);

  return {
    rows: rows.map((p) => ({
      ...p,
      name: shownProduct(p),
      model: p.model && caps(p.model),
      brand: p.brand && caps(p.brand.name),
    })),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    status,
    show,
    need,
    sort,
  };
}

export async function countProducts() {
  await requireStaff();
  return prisma.product.count();
}

/** The whole filtered list with everything about each product, for the Excel export. */
export async function getProductsForExport(params: ListParams) {
  await requireStaff();
  const { where, orderBy } = readFilters(params);
  return prisma.product.findMany({
    where,
    orderBy,
    include: {
      brand: { select: { name: true } },
      category: { select: { name: true, parent: { select: { name: true } } } },
      images: { orderBy: { sortOrder: "asc" }, select: { url: true } },
    },
  });
}

/** Categories (top level with children) and brands, for selects and filters. */
export async function getProductOptions() {
  await requireStaff();
  const [categories, brands] = await Promise.all([
    prisma.category.findMany({
      where: { parentId: null },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        children: {
          orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
          select: { id: true, name: true },
        },
      },
    }),
    prisma.brand.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);
  return { categories, brands };
}

export type ProductOptions = Awaited<ReturnType<typeof getProductOptions>>;

export async function getProductForEdit(id: string) {
  await requireStaff();
  return prisma.product.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      slug: true,
      model: true,
      sku: true,
      summary: true,
      description: true,
      categoryId: true,
      brandId: true,
      status: true,
      priceMode: true,
      price: true,
      compareAtPrice: true,
      stockStatus: true,
      specs: true,
      features: true,
      includes: true,
      accessories: true,
      documents: true,
      warrantyMonths: true,
      countryOfOrigin: true,
      isFeatured: true,
      createdAt: true,
      updatedAt: true,
      images: {
        orderBy: { sortOrder: "asc" },
        select: { id: true, url: true, alt: true, publicId: true },
      },
      _count: {
        select: {
          quotationItems: true,
          invoiceItems: {
            where: { invoice: { status: { notIn: ["DRAFT", "VOID"] } } },
          },
        },
      },
    },
  });
}

export type ProductForEdit = NonNullable<
  Awaited<ReturnType<typeof getProductForEdit>>
>;
