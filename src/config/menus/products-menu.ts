// src/config/menus/products-menu.ts
import {
  catalogMenu,
  categoryHref,
  subcategoryHref,
} from "@/config/catalog-menu";
import { featuresFor } from "@/config/menu-features";
import { brandHref } from "@/config/site";
import type { MegaMenuConfig } from "./types";

/** Adapts the existing catalogue config to the shared mega-menu shape. */
export const productsMenu: MegaMenuConfig = {
  groupsTitle: "Categories",
  featuredTitle: "Featured",
  groups: catalogMenu.map((category) => ({
    slug: category.slug,
    name: category.name,
    icon: category.icon,
    href: categoryHref(category.slug),
    count: category.count,
    items: category.subcategories.map((sub) => ({
      label: sub.name,
      href: subcategoryHref(category.slug, sub.slug),
      count: sub.count,
    })),
    chips:
      category.brands.length > 0
        ? {
            title: "Top brands",
            links: category.brands.map((brand) => ({
              label: brand,
              href: brandHref(brand),
            })),
          }
        : undefined,
    featured: featuresFor(category.slug),
    footer: {
      title: "Request a quote",
      description: `Prices for ${category.name} on request`,
      href: `/request-quote?category=${category.slug}`,
    },
  })),
};
