// src/lib/admin/featured.ts
// Back-office reads for the home-page slider (hero_slides). Each checks the session.
import "server-only";
import { categoryHref, subcategoryHref } from "@/config/catalog-menu";
import { requireStaff } from "@/lib/auth/session";
import { asHighlights, MAX_HERO_SLIDES, modelLabel } from "@/lib/catalog/hero";
import { prisma } from "@/lib/prisma";

/** The slider shows at most this many slides, hidden ones included. */
export const MAX_SLIDES = MAX_HERO_SLIDES;

/** Models one slide can list (the home page shows as many as fit, then "View all"). */
export const MAX_SLIDE_MODELS = 40;

const productPick = {
  id: true,
  name: true,
  model: true,
  status: true,
  brand: { select: { name: true } },
  images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } },
} as const;

export type SlideModel = {
  id: string;
  name: string;
  label: string;
  brand: string | null;
  status: "ACTIVE" | "DRAFT" | "ARCHIVED";
  /** The product's first photo. */
  image: string | null;
};

const toModel = (p: {
  id: string;
  name: string;
  model: string | null;
  status: "ACTIVE" | "DRAFT" | "ARCHIVED";
  brand: { name: string } | null;
  images: { url: string }[];
}): SlideModel => ({
  id: p.id,
  name: p.name,
  label: modelLabel(p),
  brand: p.brand?.name ?? null,
  status: p.status,
  image: p.images[0]?.url ?? null,
});

export async function listFeatured() {
  await requireStaff();
  const rows = await prisma.heroSlide.findMany({
    orderBy: { position: "asc" },
    select: {
      id: true,
      position: true,
      active: true,
      title: true,
      text: true,
      priceMin: true,
      priceMax: true,
      image: true,
      updatedAt: true,
      products: {
        orderBy: { position: "asc" },
        select: { product: { select: productPick } },
      },
    },
  });
  return rows.map(({ products, ...r }) => ({
    ...r,
    models: products.map((p) => toModel(p.product)),
  }));
}

export async function getFeaturedForEdit(id: string) {
  await requireStaff();
  const row = await prisma.heroSlide.findUnique({
    where: { id },
    select: {
      id: true,
      position: true,
      active: true,
      title: true,
      text: true,
      tagline: true,
      priceMin: true,
      priceMax: true,
      image: true,
      highlights: true,
      linkHref: true,
      updatedAt: true,
      updatedById: true,
      products: {
        orderBy: { position: "asc" },
        select: { product: { select: productPick } },
      },
    },
  });
  if (!row) return null;
  const { products, highlights, updatedById, ...rest } = row;
  const [editor, before, showing] = await Promise.all([
    updatedById
      ? prisma.staff.findUnique({
          where: { id: updatedById },
          select: { name: true },
        })
      : null,
    prisma.heroSlide.count({
      where: { active: true, position: { lt: row.position } },
    }),
    prisma.heroSlide.count({ where: { active: true } }),
  ]);
  return {
    ...rest,
    highlights: asHighlights(highlights),
    models: products.map((p) => toModel(p.product)),
    updatedBy: editor?.name ?? null,
    /** Its place among the slides that show, and how many show with it (0-based). */
    index: before,
    total: row.active ? showing : showing + 1,
  };
}

export type FeaturedForEdit = NonNullable<
  Awaited<ReturnType<typeof getFeaturedForEdit>>
>;

export type LinkOption = {
  href: string;
  label: string;
  group: string;
  /** Published products on that page. */
  count: number;
};

/** Category pages a slide can link to ("View all models"). */
export async function getSlideLinkOptions(): Promise<LinkOption[]> {
  await requireStaff();
  const _count = {
    select: { products: { where: { status: "ACTIVE" } } },
  } as const;
  const categories = await prisma.category.findMany({
    where: { parentId: null },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: {
      name: true,
      slug: true,
      _count,
      children: {
        orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
        select: { name: true, slug: true, _count },
      },
    },
  });
  return categories.flatMap((c) => [
    {
      href: categoryHref(c.slug),
      label: `All ${c.name}`,
      group: c.name,
      count: c.children.reduce(
        (sum, s) => sum + s._count.products,
        c._count.products,
      ),
    },
    ...c.children.map((s) => ({
      href: subcategoryHref(c.slug, s.slug),
      label: s.name,
      group: c.name,
      count: s._count.products,
    })),
  ]);
}
