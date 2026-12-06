// src/lib/admin/featured.ts
// Back-office reads for the home-page slider (featured_products). Each checks the session.
import "server-only";
import { requireStaff } from "@/lib/auth/session";
import { heroSpecs } from "@/lib/catalog/hero";
import { prisma } from "@/lib/prisma";

/** The slider shows at most this many products. */
export const MAX_SLIDES = 9;

export async function listFeatured() {
  await requireStaff();
  return prisma.featuredProduct.findMany({
    orderBy: { position: "asc" },
    select: {
      id: true,
      position: true,
      active: true,
      priceMin: true,
      priceMax: true,
      tagline: true,
      heroImage: true,
      updatedAt: true,
      product: {
        select: {
          id: true,
          name: true,
          slug: true,
          status: true,
          brand: { select: { name: true } },
        },
      },
    },
  });
}

export async function getFeaturedForEdit(id: string) {
  await requireStaff();
  const row = await prisma.featuredProduct.findUnique({
    where: { id },
    select: {
      id: true,
      position: true,
      active: true,
      priceMin: true,
      priceMax: true,
      tagline: true,
      heroImage: true,
      calibrationIncluded: true,
      highlights: true,
      updatedAt: true,
      product: {
        select: {
          id: true,
          name: true,
          slug: true,
          status: true,
          specs: true,
          brand: { select: { name: true } },
        },
      },
    },
  });
  if (!row) return null;
  const { product, highlights, ...rest } = row;
  return {
    ...rest,
    highlights: toRows(highlights),
    product: {
      id: product.id,
      name: product.name,
      slug: product.slug,
      status: product.status,
      brand: product.brand?.name ?? null,
    },
    /** What the slider shows when no highlights are picked. */
    autoHighlights: heroSpecs([], product.specs),
  };
}

export type FeaturedForEdit = NonNullable<
  Awaited<ReturnType<typeof getFeaturedForEdit>>
>;

const toRows = (raw: unknown) =>
  Array.isArray(raw)
    ? raw.flatMap((r) =>
        r && typeof r === "object" && "label" in r
          ? [
              {
                label: String((r as { label: unknown }).label ?? ""),
                value: String((r as { value?: unknown }).value ?? ""),
              },
            ]
          : [],
      )
    : [];
