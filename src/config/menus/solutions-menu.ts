// src/config/menus/solutions-menu.ts
// The Solutions mega menu, built from the published solution areas, which are written in
// the back office (/admin/solutions) and loaded by lib/content/solutions.ts.
// Shared by server and client code; keep it to plain data and functions.
import { type LucideIcon, Wrench } from "lucide-react";
import { categoryHref } from "@/config/catalog-menu";
import { CATEGORY_ICONS, isCategoryIconName } from "@/config/category-icons";
import { fallbackFeatures, type MenuFeature } from "@/config/menu-features";
import { categoryPicture } from "@/config/showcase";
import { toSlug } from "@/config/site";
import type { MegaLink, MegaMenuConfig } from "./types";

/** What menus and cards need about one published solution area. */
export type SolutionSummary = {
  slug: string;
  name: string;
  /** Icon name from config/category-icons.ts. */
  icon: string | null;
  summary: string;
  coverImage: string | null;
  /** "What we do": the name of each job, without its explanation. */
  services: string[];
  /** Product category slugs ("Instruments we use"). */
  productCategories: string[];
  highlightCategory: string | null;
  highlightText: string;
  /** Guide card, when its article is published; otherwise the general guide is used. */
  story: MenuFeature | null;
};

/** A product category name, from the live catalogue. */
export type CategoryName = { slug: string; name: string };

export const solutionHref = (slug: string) => `/solutions/${slug}`;

export const solutionIcon = (name: string | null): LucideIcon =>
  isCategoryIconName(name) ? CATEGORY_ICONS[name] : Wrench;

/**
 * One "What we do" line as stored: "VLF testing: proves a repaired cable…". The part after
 * the colon explains the job on the solution page; menus and cards show only the name.
 */
export function splitServiceLine(line: string) {
  const i = line.indexOf(": ");
  return i > 0
    ? { name: line.slice(0, i).trim(), text: line.slice(i + 2).trim() }
    : { name: line.trim(), text: "" };
}

/** The line as stored. A colon in the name would divide it in the wrong place. */
export function joinServiceLine(name: string, text: string) {
  const plain = name
    .trim()
    .replace(/:$/, "")
    .replace(/\s*:\s+/g, " - ");
  return text.trim() ? `${plain}: ${text.trim()}` : plain;
}

/** Anchor for one "What we do" line: "VLF testing" → vlf-testing. */
export const serviceAnchor = (line: string) => toSlug(line);

/** "What we do" lines as links to their anchors on the solution page. */
export const serviceLinks = (s: SolutionSummary): MegaLink[] =>
  s.services.map((label) => ({
    label,
    href: `${solutionHref(s.slug)}#${serviceAnchor(label)}`,
  }));

/** Product-category chips, named from the live catalogue (unknown slugs are skipped). */
export const categoryChips = (
  slugs: string[],
  categories: CategoryName[],
): MegaLink[] =>
  slugs.flatMap((slug) => {
    const c = categories.find((x) => x.slug === slug);
    return c ? [{ label: c.name, href: categoryHref(c.slug) }] : [];
  });

/** The coloured menu card: a product category, or else booking a visit. */
export function solutionHighlight(
  s: SolutionSummary,
  categories: CategoryName[],
): MenuFeature {
  const c = categories.find((x) => x.slug === s.highlightCategory);
  return c
    ? {
        kind: "Products",
        title: c.name,
        description: s.highlightText || "Instruments we supply and calibrate",
        href: categoryHref(c.slug),
      }
    : {
        kind: "Service",
        title: "Book an on-site inspection",
        description:
          s.highlightText || "Our engineers come to your plant or site",
        href: `/request-quote?service=${s.slug}`,
      };
}

export function buildSolutionsMenu(
  solutions: SolutionSummary[],
  categories: CategoryName[],
): MegaMenuConfig {
  return {
    groupsTitle: "Solutions",
    all: { label: "All solutions", href: "/solutions" },
    featuredTitle: "Featured",
    groups: solutions.map((s) => {
      const chips = categoryChips(s.productCategories, categories);
      return {
        slug: s.slug,
        name: s.name,
        icon: solutionIcon(s.icon),
        href: solutionHref(s.slug),
        summary: s.summary,
        picture: categoryPicture(
          s.highlightCategory ?? s.productCategories[0] ?? "",
        ),
        items: serviceLinks(s),
        chips: chips.length
          ? { title: "Instruments we use", links: chips }
          : undefined,
        featured: {
          highlight: solutionHighlight(s, categories),
          story: s.story ?? fallbackFeatures.story,
        },
        footer: {
          title: "Request a service",
          description: "Tell us the job and we'll quote",
          href: `/request-quote?service=${s.slug}`,
        },
      };
    }),
  };
}
