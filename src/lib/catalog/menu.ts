// src/lib/catalog/menu.ts
// Categories for the header mega menu, the mobile menu and the footer, read from the
// database so categories added, renamed, reordered or deleted in the back office show up
// everywhere. Cached until the catalogue changes (the admin refreshes the "catalog" tag).
//
// Plain data only (no icon components), so it can be handed to client menus; they turn
// the icon name into an icon with categoryIcon() (config/category-icons.ts).
import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getTilePhotos } from "./data";

export type CatalogMenuItem = {
  name: string;
  slug: string;
  /** Icon picked in the back office (null: the built-in or generic one). */
  icon: string | null;
  /** Active products here and in every sub-category. */
  count: number;
  subcategories: {
    name: string;
    slug: string;
    count: number;
    /** One product photo that stands for it. */
    photo: string | null;
  }[];
  /** Brands with the most products in this category (up to 5). */
  brands: { name: string; slug: string; logo: string | null }[];
};

const TOP_BRANDS = 5;

export async function getCatalogMenu(): Promise<CatalogMenuItem[]> {
  "use cache: remote";
  cacheLife("max");
  cacheTag("catalog", "categories");

  const [categories, counts, brands, photos] = await Promise.all([
    prisma.category.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        slug: true,
        icon: true,
        parentId: true,
      },
    }),
    prisma.product.groupBy({
      by: ["categoryId", "brandId"],
      where: { status: "ACTIVE" },
      _count: { _all: true },
    }),
    prisma.brand.findMany({
      where: { isActive: true },
      select: { id: true, name: true, slug: true, logoUrl: true },
    }),
    getTilePhotos(),
  ]);

  const brandOf = new Map(brands.map((b) => [b.id, b]));
  const topOf = new Map<string, string>();
  for (const c of categories) topOf.set(c.id, c.parentId ?? c.id);

  const perCategory = new Map<string, number>();
  const brandCounts = new Map<string, Map<string, number>>();
  for (const row of counts) {
    const n = row._count._all;
    perCategory.set(row.categoryId, (perCategory.get(row.categoryId) ?? 0) + n);
    const top = topOf.get(row.categoryId);
    if (top && row.brandId && brandOf.has(row.brandId)) {
      const map = brandCounts.get(top) ?? new Map<string, number>();
      map.set(row.brandId, (map.get(row.brandId) ?? 0) + n);
      brandCounts.set(top, map);
    }
  }

  return (
    categories
      .filter((c) => !c.parentId)
      .map((top) => {
        const subcategories = categories
          .filter((c) => c.parentId === top.id)
          .map((c) => ({
            name: c.name,
            slug: c.slug,
            count: perCategory.get(c.id) ?? 0,
            photo: photos.category[c.id] ?? null,
          }))
          .filter((c) => c.count > 0);
        const topBrands = [...(brandCounts.get(top.id) ?? new Map()).entries()]
          .sort((a, b) => b[1] - a[1])
          .slice(0, TOP_BRANDS)
          .map(([id]) => {
            const b = brandOf.get(id);
            return {
              name: b?.name ?? "",
              slug: b?.slug ?? "",
              logo: b?.logoUrl ?? null,
            };
          });
        return {
          name: top.name,
          slug: top.slug,
          icon: top.icon,
          count:
            (perCategory.get(top.id) ?? 0) +
            subcategories.reduce((n, c) => n + c.count, 0),
          subcategories,
          brands: topBrands,
        };
      })
      // Same rule as the category pages: empty or hidden categories stay out of the menus
      .filter((c) => c.count > 0)
  );
}

/** slug -> picked icon name, for <CategoryIconsProvider>. */
export async function getCategoryIconNames(): Promise<Record<string, string>> {
  const menu = await getCatalogMenu();
  return Object.fromEntries(
    menu.flatMap((c) => (c.icon ? [[c.slug, c.icon]] : [])),
  );
}
