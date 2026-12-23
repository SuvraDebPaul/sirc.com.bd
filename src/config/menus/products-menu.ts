// src/config/menus/products-menu.ts
// The Products mega menu, built from the live category list (lib/catalog/menu.ts).
import { categoryHref, subcategoryHref } from "@/config/catalog-menu";
import { categoryIcon } from "@/config/category-icons";
import { featuresFor } from "@/config/menu-features";
import { categoryPicture } from "@/config/showcase";
import type { CatalogMenuItem } from "@/lib/catalog/menu";
import type { MegaMenuConfig } from "./types";

export function buildProductsMenu(catalog: CatalogMenuItem[]): MegaMenuConfig {
  return {
    groupsTitle: "Categories",
    all: { label: "All products", href: "/products" },
    featuredTitle: "Featured",
    groups: catalog.map((category) => ({
      slug: category.slug,
      name: category.name,
      icon: categoryIcon(category.slug, category.icon),
      href: categoryHref(category.slug),
      count: category.count,
      picture: categoryPicture(category.slug),
      items: category.subcategories.map((sub) => ({
        label: sub.name,
        href: subcategoryHref(category.slug, sub.slug),
        count: sub.count,
        image: sub.photo,
      })),
      chips:
        category.brands.length > 0
          ? {
              title: "Top brands",
              links: category.brands.map((brand) => ({
                label: brand.name,
                href: `/brand/${brand.slug}`,
                image: brand.logo,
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
}
