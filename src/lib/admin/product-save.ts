// src/lib/admin/product-save.ts
// Shared by everything that changes products (product-actions.ts, product-import.ts): a free
// web address, refreshing the website pages that show them, and their history.
import "server-only";
import { updateTag } from "next/cache";
import { prisma } from "@/lib/prisma";

export async function uniqueSlug(base: string, excludeId?: string) {
  const root = base.slice(0, 110) || "product";
  for (let i = 1; i < 50; i++) {
    const candidate = i === 1 ? root : `${root}-${i}`;
    const clash = await prisma.product.findFirst({
      where: {
        slug: candidate,
        ...(excludeId ? { NOT: { id: excludeId } } : {}),
      },
      select: { id: true },
    });
    if (!clash) return candidate;
  }
  return `${root}-${Date.now().toString(36)}`;
}

/**
 * Re-render only the storefront pages that show these products. `structural` changes
 * (publish/unpublish, new category or brand, create, delete) also refresh counts and
 * listings across the catalogue.
 */
export async function refreshStorefront(
  productIds: string[],
  extra: { slugs?: string[]; categoryIds?: string[]; brandIds?: string[] } = {},
  structural = false,
) {
  const products = await prisma.product.findMany({
    where: { id: { in: productIds } },
    select: {
      slug: true,
      categoryId: true,
      brandId: true,
      heroSlides: { select: { slideId: true }, take: 1 },
    },
  });
  const slugs = new Set([
    ...products.map((p) => p.slug),
    ...(extra.slugs ?? []),
  ]);
  const categoryIds = [
    ...products.map((p) => p.categoryId),
    ...(extra.categoryIds ?? []),
  ];
  const brandIds = [
    ...products.map((p) => p.brandId),
    ...(extra.brandIds ?? []),
  ].filter((b): b is string => Boolean(b));

  const [categories, brands] = await Promise.all([
    prisma.category.findMany({
      where: { id: { in: categoryIds } },
      select: { slug: true, parent: { select: { slug: true } } },
    }),
    prisma.brand.findMany({
      where: { id: { in: brandIds } },
      select: { slug: true },
    }),
  ]);

  const tags = new Set<string>(["search", "featured"]);
  for (const s of slugs) tags.add(`product:${s}`);
  for (const c of categories) tags.add(`category:${c.parent?.slug ?? c.slug}`);
  for (const b of brands) tags.add(`brand:${b.slug}`);
  // Product names, models and status show in the home slider's model lists
  if (products.some((p) => p.heroSlides.length)) tags.add("hero");
  if (structural)
    for (const t of ["categories", "brands", "stats", "hero"]) tags.add(t);
  for (const t of tags) updateTag(t);
}

export function logProduct(
  productId: string,
  staffId: string,
  action: string,
  detail: string,
) {
  return prisma.activity.create({
    data: {
      subjectType: "PRODUCT",
      subjectId: productId,
      staffId,
      action,
      detail,
    },
  });
}
