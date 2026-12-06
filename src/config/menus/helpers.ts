// src/config/menus/helpers.ts
import {
  catalogMenu,
  categoryHref,
  subcategoryHref,
} from "@/config/catalog-menu";
import { toSlug } from "@/config/site";
import type { MegaLink } from "./types";

/** Turns plain item names into links to anchors on one page: "VLF testing" → /solutions/cable-testing#vlf-testing */
export const anchorsOn = (page: string, names: string[]): MegaLink[] =>
  names.map((label) => ({ label, href: `${page}#${toSlug(label)}` }));

/** Product-category chips by slug, with names taken from catalog-menu.ts (unknown slugs are skipped). */
export const productChips = (slugs: string[]): MegaLink[] =>
  slugs.flatMap((slug) => {
    const category = catalogMenu.find((c) => c.slug === slug);
    return category ? [{ label: category.name, href: categoryHref(slug) }] : [];
  });

/**
 * Product rows from "category" or "category/sub-category" references, with names and
 * counts taken live from catalog-menu.ts. Unknown references are skipped.
 *   productLinks(["electrical/clamp-meters", "calibration"])
 */
export const productLinks = (refs: string[]): MegaLink[] =>
  refs.flatMap((ref) => {
    const [categorySlug, subSlug] = ref.split("/");
    const category = catalogMenu.find((c) => c.slug === categorySlug);
    if (!category) return [];
    if (!subSlug) {
      return [
        {
          label: category.name,
          href: categoryHref(category.slug),
          count: category.count,
        },
      ];
    }
    const sub = category.subcategories.find((s) => s.slug === subSlug);
    return sub
      ? [
          {
            label: sub.name,
            href: subcategoryHref(category.slug, sub.slug),
            count: sub.count,
          },
        ]
      : [];
  });

/** A "Products" highlight card that points at one of our product categories. */
export const productHighlight = (slug: string, description: string) => {
  const category = catalogMenu.find((c) => c.slug === slug);
  return {
    kind: "Products" as const,
    title: category?.name ?? slug,
    description,
    href: categoryHref(slug),
  };
};
