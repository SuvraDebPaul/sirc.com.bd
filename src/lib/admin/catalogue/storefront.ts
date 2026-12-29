// src/lib/admin/catalogue/storefront.ts
// After a save: works out which pages of the website show what changed, and refreshes only
// their labels (lib/catalog/labels.ts). Making pages again costs database and hosting
// allowance, so an edit to a draft refreshes nothing, a new description only the product's
// own page, and a new price also the lists and the few pages it's a neighbour on.
import "server-only";
import { updateTag } from "next/cache";
import { label } from "@/lib/catalog/labels";
import { prisma } from "@/lib/prisma";

/** Up to this many products, a category's pages all get a new neighbour at once. */
const SMALL_CATEGORY = 40;

/* --------------------------------------------------------------- products */

/** What the website shows of products now. Read it before a change and pass it on after. */
export async function onWebsite(ids: string[]) {
  const rows = await prisma.product.findMany({
    where: { id: { in: ids }, status: "ACTIVE" },
    select: {
      id: true,
      slug: true,
      name: true,
      model: true,
      sku: true,
      priceMode: true,
      price: true,
      compareAtPrice: true,
      stockStatus: true,
      isFeatured: true,
      categoryId: true,
      brandId: true,
      brand: { select: { slug: true } },
      category: { select: { slug: true, parent: { select: { slug: true } } } },
      images: {
        select: { url: true },
        orderBy: { sortOrder: "asc" },
        take: 1,
      },
      heroSlides: { select: { slideId: true }, take: 1 },
    },
  });
  return rows.map(({ brand, category, images, heroSlides, ...p }) => ({
    ...p,
    brand: brand?.slug ?? null,
    sub: category.parent ? category.slug : null,
    top: category.parent?.slug ?? category.slug,
    photo: images[0]?.url ?? null,
    onSlide: heroSlides.length > 0,
  }));
}
export type OnWebsite = Awaited<ReturnType<typeof onWebsite>>[number];

/** Everything a small card of the product shows, or its place in a list depends on. */
const cardOf = (p: OnWebsite | undefined) =>
  p &&
  [
    p.slug,
    p.name,
    p.model,
    p.priceMode,
    p.price,
    p.compareAtPrice,
    p.stockStatus,
    p.isFeatured,
    p.categoryId,
    p.brandId,
    p.photo,
  ].join("\n");

/** Whether it can be on the "Ready to ship" shelf, and where. */
const readiness = (p: OnWebsite | undefined) =>
  p?.priceMode === "FIXED" && p.stockStatus === "IN_STOCK"
    ? [p.name, p.isFeatured, p.categoryId].join("\n")
    : "";

/**
 * Refreshes what shows these products. `before` is onWebsite() from before the change;
 * `ids` are the products as they are now (left out: deleted).
 */
export async function refreshProducts(before: OnWebsite[], ids: string[]) {
  const was = new Map(before.map((p) => [p.id, p]));
  const is = new Map((await onWebsite(ids)).map((p) => [p.id, p]));
  const tags = new Set<string>();
  const came: OnWebsite[] = [];
  const left: OnWebsite[] = [];

  for (const id of new Set([...was.keys(), ...is.keys()])) {
    const b = was.get(id);
    const a = is.get(id);
    const both = [a, b].filter((p) => p !== undefined);
    for (const p of both) tags.add(label.product(p.slug));
    if (a?.sku !== b?.sku) for (const p of both) tags.add(label.search(p.top));
    if (cardOf(a) === cardOf(b)) continue;

    for (const p of both) {
      tags.add(label.card(p.slug));
      tags.add(label.list(p.top, p.sub));
      tags.add(label.search(p.top));
      if (p.brand) tags.add(label.brand(p.brand));
      if (p.onSlide) tags.add(label.hero);
    }
    if (readiness(a) !== readiness(b)) tags.add(label.featured);

    const moved =
      !a || !b || a.categoryId !== b.categoryId || a.brandId !== b.brandId;
    if (moved && a) came.push(a);
    if (moved && b) left.push(b);
    // Its photo may stand for the category and the brand
    const lostPhoto = b?.photo && a?.photo !== b.photo;
    if (moved || lostPhoto) {
      for (const p of both) tags.add(label.counts(p.top));
      for (const t of [label.brands, label.stats, label.hero]) tags.add(t);
      if (b?.brand) tags.add(label.brandCard(b.brand));
    }
  }
  if (came.length || left.length)
    for (const t of await emptiedOrFilled(came, left)) tags.add(t);
  for (const t of tags) updateTag(t);
}

/** Categories and brands that got their first product, or lost their last. */
async function emptiedOrFilled(came: OnWebsite[], left: OnWebsite[]) {
  const tags: string[] = [];
  const all = [...came, ...left];
  const tops = [...new Set(all.map((p) => p.top))];
  const brandIds = [...new Set(all.map((p) => p.brandId))].filter(
    (id): id is string => Boolean(id),
  );
  const [categories, brands] = await Promise.all([
    prisma.category.findMany({
      where: {
        OR: [{ slug: { in: tops } }, { parent: { slug: { in: tops } } }],
      },
      select: {
        slug: true,
        parent: { select: { slug: true } },
        _count: { select: { products: { where: { status: "ACTIVE" } } } },
      },
    }),
    prisma.brand.findMany({
      where: { id: { in: brandIds } },
      select: {
        slug: true,
        _count: { select: { products: { where: { status: "ACTIVE" } } } },
      },
    }),
  ]);

  /** How many there are now, and how many there were. */
  const numbers = (now: number, is: (p: OnWebsite) => boolean) => ({
    now,
    was: now - came.filter(is).length + left.filter(is).length,
  });
  const changedSides = (n: { now: number; was: number }) =>
    Boolean(n.now) !== Boolean(n.was);

  for (const top of tops) {
    const inside = categories.filter((c) => (c.parent?.slug ?? c.slug) === top);
    const total = numbers(
      inside.reduce((sum, c) => sum + c._count.products, 0),
      (p) => p.top === top,
    );
    const parts = inside.map((c) =>
      numbers(
        c._count.products,
        (p) => p.top === top && (p.sub ?? p.top) === c.slug,
      ),
    );
    if (parts.some(changedSides)) tags.push(label.directory);
    if (!total.now) tags.push(label.frame);
    if (total.now <= SMALL_CATEGORY && came.some((p) => p.top === top))
      tags.push(label.shelf(top));
  }
  for (const brand of brands) {
    const total = numbers(brand._count.products, (p) => p.brand === brand.slug);
    if (changedSides(total)) {
      tags.push(label.brandNames, label.brandCard(brand.slug));
      if (!total.now) tags.push(label.frame);
    }
  }
  return tags;
}

/* -------------------------------------------------- categories and brands */

type Filed = { slug: string; name: string; isActive: boolean };

/** After a category was added, changed, moved or removed (null: it wasn't there, or isn't). */
export function refreshCategory(
  before: (Filed & { top: string | null }) | null,
  after: (Filed & { top: string | null }) | null,
) {
  updateTag(label.catalog);
  if (!before) return;
  const same =
    before.name === after?.name &&
    before.slug === after.slug &&
    before.top === after.top;
  if (!same) updateTag(label.ofCategory(before.slug));
  // The footer lists the main categories
  const linked = before.isActive && !before.top;
  const works = after?.isActive && !after.top && after.slug === before.slug;
  if (linked && !works) updateTag(label.frame);
}

/** After a brand was added, changed or removed. */
export function refreshBrand(before: Filed | null, after: Filed | null) {
  updateTag(label.catalog);
  if (!before) return;
  const same =
    before.slug === after?.slug && before.isActive === after.isActive;
  if (!same || before.name !== after?.name)
    updateTag(label.ofBrand(before.slug));
  if (before.isActive && !(same && after?.isActive)) updateTag(label.frame);
}
