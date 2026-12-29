// src/lib/catalog/menu.ts
// Categories for the header mega menu and the mobile menu, read from the database so
// categories added, renamed, reordered or deleted in the back office show up everywhere.
//
// Plain data only (no icon components), so it can be handed to client menus; they show the
// icon by its name with <NamedIcon>.
import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { getCategories, getDirectory } from "./data";
import { label } from "./labels";
import { readTopBrands } from "./rows";

export type CatalogMenuItem = {
  name: string;
  slug: string;
  /** Icon name: picked in the back office, else the built-in or generic one. */
  icon: string;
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

async function getTopBrands() {
  "use cache: remote";
  cacheLife("max");
  cacheTag(label.catalog, label.brands);

  return readTopBrands(TOP_BRANDS);
}

export async function getCatalogMenu(): Promise<CatalogMenuItem[]> {
  const [directory, categories, brands] = await Promise.all([
    getDirectory(),
    getCategories(),
    getTopBrands(),
  ]);
  return categories.map((c) => ({
    name: c.name,
    slug: c.slug,
    icon: directory.find((d) => d.slug === c.slug)?.icon ?? "Boxes",
    count: c.count,
    subcategories: c.children,
    brands: brands
      .filter((b) => b.top === c.slug)
      .map(({ name, slug, logo }) => ({ name, slug, logo })),
  }));
}
