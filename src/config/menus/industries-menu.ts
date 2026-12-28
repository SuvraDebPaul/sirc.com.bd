// src/config/menus/industries-menu.ts
// The Industries mega menu, built from the published industries, which are written in the
// back office (/admin/industries) and loaded by lib/content/industries.ts.
// Middle column = products for that industry; chips below = related solution areas.
// Shared by server and client code; keep it to plain data and functions.
import { Factory, type LucideIcon } from "lucide-react";
import { categoryHref, subcategoryHref } from "@/config/catalog-menu";
import { iconByName } from "@/config/category-icons";
import {
  type FeatureKind,
  fallbackFeatures,
  type MenuFeature,
} from "@/config/menu-features";
import { categoryPicture } from "@/config/showcase";
import type { CatalogMenuItem } from "@/lib/catalog/menu";
import { solutionHref } from "./solutions-menu";
import type { MegaLink, MegaMenuConfig } from "./types";

/** What menus and cards need about one published industry. */
export type IndustrySummary = {
  slug: string;
  name: string;
  /** Icon name from config/category-icons.ts. */
  icon: string | null;
  summary: string;
  coverImage: string | null;
  /** "category" or "category/sub-category" slugs. */
  products: string[];
  /** Solution area slugs. */
  solutions: string[];
  /** Core service slugs. */
  services: string[];
  /** Menu card, or null for the general one. */
  highlight: MenuFeature | null;
  /** Guide card, when its article is published; otherwise the general guide is used. */
  story: MenuFeature | null;
};

export const industryHref = (slug: string) => `/industries/${slug}`;

export const industryIcon = (name: string | null): LucideIcon =>
  iconByName(name, Factory);

/** The label above a menu card, from where it links. */
export const featureKindFor = (href: string): FeatureKind =>
  href.startsWith("/solutions/")
    ? "Solution"
    : href.startsWith("/category/")
      ? "Products"
      : href.startsWith("/blog/")
        ? "Guide"
        : "Service";

/**
 * Product links from "category" or "category/sub-category" references, named and counted
 * from the live catalogue. Unknown references are skipped.
 */
export function productRefLinks(
  refs: string[],
  catalog: CatalogMenuItem[],
): MegaLink[] {
  return refs.flatMap((ref) => {
    const [categorySlug, subSlug] = ref.split("/");
    const category = catalog.find((c) => c.slug === categorySlug);
    if (!category) return [];
    if (!subSlug)
      return [
        {
          label: category.name,
          href: categoryHref(category.slug),
          count: category.count,
        },
      ];
    const sub = category.subcategories.find((s) => s.slug === subSlug);
    return sub
      ? [
          {
            label: sub.name,
            href: subcategoryHref(category.slug, sub.slug),
            count: sub.count,
            image: sub.photo,
          },
        ]
      : [];
  });
}

/** Related solution areas that are published, in the industry's order. */
export function solutionLinksFor(
  industry: IndustrySummary,
  solutions: { slug: string; name: string }[],
): MegaLink[] {
  return industry.solutions.flatMap((slug) => {
    const s = solutions.find((x) => x.slug === slug);
    return s ? [{ label: s.name, href: solutionHref(s.slug) }] : [];
  });
}

/** The menu card; the general one when the page it leads to isn't on the website now. */
export function industryHighlight(
  industry: IndustrySummary,
  catalog: CatalogMenuItem[],
  solutions: { slug: string }[],
): MenuFeature {
  const h = industry.highlight;
  if (!h) return fallbackFeatures.highlight;
  const [, kind, slug, sub] = h.href.split(/[#?]/)[0].split("/");
  const there =
    kind === "solutions"
      ? solutions.some((s) => s.slug === slug)
      : kind === "category"
        ? catalog.some(
            (c) =>
              c.slug === slug &&
              (!sub || c.subcategories.some((s) => s.slug === sub)),
          )
        : true;
  return there ? h : fallbackFeatures.highlight;
}

export function buildIndustriesMenu(
  industries: IndustrySummary[],
  catalog: CatalogMenuItem[],
  solutions: { slug: string; name: string }[],
): MegaMenuConfig {
  return {
    groupsTitle: "Industries",
    all: { label: "All industries", href: "/industries" },
    featuredTitle: "Featured",
    groups: industries.map((i) => {
      const chips = solutionLinksFor(i, solutions);
      return {
        slug: i.slug,
        name: i.name,
        icon: industryIcon(i.icon),
        href: industryHref(i.slug),
        summary: i.summary,
        picture: categoryPicture(i.products[0]?.split("/")[0] ?? ""),
        items: productRefLinks(i.products, catalog),
        chips: chips.length
          ? { title: "Related solutions", links: chips }
          : undefined,
        featured: {
          highlight: industryHighlight(i, catalog, solutions),
          story: i.story ?? fallbackFeatures.story,
        },
        footer: {
          title: "Talk to an engineer",
          description: `Tell us what your ${i.name} site needs`,
          href: `/contact?industry=${i.slug}`,
        },
      };
    }),
  };
}
