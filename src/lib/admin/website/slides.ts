// src/lib/admin/website/slides.ts
// Back-office reads for the slider of the home page (/admin/featured, table hero_slides).
import "server-only";
import { io } from "next/cache";
import { categoryHref, subcategoryHref } from "@/config/catalog-menu";
import { requireStaff } from "@/lib/auth/session";
import { asHighlights, modelLabel } from "@/lib/catalog/hero";
import { SLIDE_LIMIT } from "@/lib/catalog/hero-slots";
import { caps, shownProduct, shownText } from "@/lib/catalog/naming";
import { slideGaps } from "@/lib/content/gaps";
import { prisma } from "@/lib/prisma";

/** Models one slide can list (the home page shows as many as fit, then "View all"). */
export const MAX_SLIDE_MODELS = 40;

export const modelPick = {
  id: true,
  name: true,
  model: true,
  status: true,
  brand: { select: { name: true } },
  images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } },
} as const;

export type SlideModel = {
  id: string;
  /** Model number, or the name minus the brand. */
  label: string;
  name: string;
  brand: string | null;
  /** On the website; others are left off the slide. */
  live: boolean;
  /** The product's first photo. */
  image: string | null;
};

export const toModel = (p: {
  id: string;
  name: string;
  model: string | null;
  status: string;
  brand: { name: string } | null;
  images: { url: string }[];
}): SlideModel => ({
  id: p.id,
  label: modelLabel(p),
  name: shownProduct(p),
  brand: p.brand && caps(p.brand.name),
  live: p.status === "ACTIVE",
  image: p.images[0]?.url ?? null,
});

const products = {
  orderBy: { position: "asc" },
  select: { product: { select: modelPick } },
} as const;

/** Every slide in the order of the home page, with what each still lacks. */
/** Slides the home page shows at most; hidden ones don't count. */
export async function slideLimit(): Promise<number> {
  const s = await prisma.siteSettings.findUnique({
    where: { id: 1 },
    select: { heroSlidesMax: true },
  });
  return s?.heroSlidesMax ?? SLIDE_LIMIT.start;
}

export async function listSlides() {
  const me = await requireStaff();
  await io();
  const [slides, max] = await Promise.all([
    prisma.heroSlide.findMany({
      orderBy: { position: "asc" },
      include: { products },
    }),
    slideLimit(),
  ]);
  return {
    me,
    max,
    rows: slides.map((s) => {
      const models = s.products.map((p) => toModel(p.product));
      return {
        id: s.id,
        title: shownText(
          s.title,
          models.map((m) => m.name),
        ),
        text: s.text,
        priceMin: s.priceMin,
        priceMax: s.priceMax,
        image: s.image,
        active: s.active,
        models,
        gaps: slideGaps({
          text: s.text,
          tagline: s.tagline,
          photo: s.image,
          models: models.filter((m) => m.live).length,
          highlights: asHighlights(s.highlights).length,
          link: s.linkHref,
        }),
      };
    }),
  };
}

export async function getSlideForEdit(id: string) {
  await requireStaff();
  await io();
  const s = await prisma.heroSlide.findUnique({
    where: { id },
    include: { products },
  });
  if (!s) return null;
  const [editor, before, showing] = await Promise.all([
    s.updatedById
      ? prisma.staff.findUnique({
          where: { id: s.updatedById },
          select: { name: true },
        })
      : null,
    prisma.heroSlide.count({
      where: { active: true, position: { lt: s.position } },
    }),
    prisma.heroSlide.count({ where: { active: true } }),
  ]);
  return {
    id: s.id,
    status: s.active ? "PUBLISHED" : "DRAFT",
    title: s.title,
    text: s.text,
    tagline: s.tagline,
    priceMin: s.priceMin,
    priceMax: s.priceMax,
    coverImage: s.image,
    highlights: asHighlights(s.highlights),
    linkHref: s.linkHref,
    models: s.products.map((p) => toModel(p.product)),
    updatedAt: s.updatedAt,
    updatedBy: editor?.name ?? null,
    /** Its place among the slides that show, from 0, and how many there are with it. */
    place: { index: before, total: s.active ? showing : showing + 1 },
  };
}

export type SlideForEdit = NonNullable<
  Awaited<ReturnType<typeof getSlideForEdit>>
>;

/** For a new slide: the last place. */
export async function newSlidePlace() {
  await requireStaff();
  await io();
  const showing = await prisma.heroSlide.count({ where: { active: true } });
  return { index: showing, total: showing + 1 };
}

export type SlidePage = {
  href: string;
  label: string;
  group: string;
  /** Published products on it. */
  count: number;
};

/** The category pages a slide can open. */
export async function slidePages(): Promise<SlidePage[]> {
  await io();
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
