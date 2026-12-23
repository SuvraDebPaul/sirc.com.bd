// src/config/menus/types.ts
import type { LucideIcon } from "lucide-react";
import type { CategoryFeatures } from "@/config/menu-features";

export type MegaLink = {
  label: string;
  href: string;
  count?: number;
  /** Product photo (column 2 rows) or small logo (brand chips) before the label. */
  image?: string | null;
};

/** One row in column 1, and everything columns 2 and 3 show when it is active. */
export type MegaGroup = {
  slug: string;
  name: string;
  icon: LucideIcon;
  href: string;
  /** Shown next to the name in column 1 and in "View all N". Omit to hide. */
  count?: number;
  /** Line under the name at the top of column 2. */
  summary?: string;
  /** Ready-made line-up beside it: a file name from config/showcase.ts. */
  picture: string | null;
  /** Column 2 rows. */
  items: MegaLink[];
  /** Small ↗ chips under the column 2 list (brands, related products…). */
  chips?: { title: string; links: MegaLink[] };
  /** Column 3 cards. */
  featured: CategoryFeatures;
  /** Column 3 pinned footer link. */
  footer: { title: string; description: string; href: string };
};

/** Everything one mega menu (Products, Solutions, Industries) needs. */
export type MegaMenuConfig = {
  groupsTitle: string;
  /** Pinned under column 1: the page listing every group. */
  all: { label: string; href: string };
  featuredTitle: string;
  groups: MegaGroup[];
};
