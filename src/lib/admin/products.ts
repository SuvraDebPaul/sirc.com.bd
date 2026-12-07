// src/lib/admin/products.ts
// Back-office reads for products. Each checks the session itself.
import "server-only";
import { requireStaff } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import type { Prisma, ProductStatus } from "../../../generated/prisma/client";
import { productStatuses } from "./labels";
import { PAGE_SIZE } from "./queries";

type ListParams = {
  status?: string;
  q?: string;
  category?: string;
  brand?: string;
  /** One of PRODUCT_NEEDS: products that are missing something. */
  need?: string;
  page?: string;
};

/** "Needs attention" filters for the products list (linked from the overview). */
export const PRODUCT_NEEDS = {
  photos: { label: "Without photos", where: { images: { none: {} } } },
  stock: { label: "Out of stock", where: { stockStatus: "OUT_OF_STOCK" } },
  brand: { label: "Without a brand", where: { brandId: null } },
} satisfies Record<string, { label: string; where: Prisma.ProductWhereInput }>;

export type ProductNeed = keyof typeof PRODUCT_NEEDS;

const isProductNeed = (v: string | undefined): v is ProductNeed =>
  Boolean(v && Object.hasOwn(PRODUCT_NEEDS, v));

export async function listProducts(params: ListParams) {
  await requireStaff();
  const status = productStatuses.find((s) => s === params.status);
  const need = isProductNeed(params.need) ? params.need : undefined;
  const page = Math.max(1, Math.min(1000, Number(params.page) || 1));
  const term = params.q?.trim().slice(0, 100);

  const where: Prisma.ProductWhereInput = {
    ...(status ? { status } : {}),
    ...(params.category
      ? {
          OR: [
            { categoryId: params.category },
            { category: { parentId: params.category } },
          ],
        }
      : {}),
    ...(params.brand ? { brandId: params.brand } : {}),
    ...(need ? PRODUCT_NEEDS[need].where : {}),
    ...(term
      ? {
          AND: [
            {
              OR: [
                { name: { contains: term, mode: "insensitive" } },
                { model: { contains: term, mode: "insensitive" } },
                { sku: { contains: term, mode: "insensitive" } },
                { slug: { contains: term.toLowerCase() } },
              ],
            },
          ],
        }
      : {}),
  };

  const [rows, total, counts] = await Promise.all([
    prisma.product.findMany({
      where,
      orderBy: [{ updatedAt: "desc" }],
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
        stockStatus: true,
        updatedAt: true,
        brand: { select: { name: true } },
        category: {
          select: { name: true, parent: { select: { name: true } } },
        },
        images: {
          select: { url: true },
          orderBy: { sortOrder: "asc" },
          take: 1,
        },
      },
    }),
    prisma.product.count({ where }),
    prisma.product.groupBy({ by: ["status"], _count: true }),
  ]);

  return {
    rows,
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    status,
    need,
    counts: Object.fromEntries(
      counts.map((c) => [c.status, c._count]),
    ) as Partial<Record<ProductStatus, number>>,
  };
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
      stockQty: true,
      specs: true,
      features: true,
      includes: true,
      accessories: true,
      documents: true,
      warrantyMonths: true,
      isFeatured: true,
      createdAt: true,
      updatedAt: true,
      images: {
        orderBy: { sortOrder: "asc" },
        select: { id: true, url: true, alt: true, publicId: true },
      },
      category: { select: { slug: true, parent: { select: { slug: true } } } },
      _count: { select: { orderItems: true, quoteItems: true } },
    },
  });
}

export type ProductForEdit = NonNullable<
  Awaited<ReturnType<typeof getProductForEdit>>
>;
