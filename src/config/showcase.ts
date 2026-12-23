// src/config/showcase.ts
// Ready-made pictures of our instruments, in public/images/showcase. Each one is two files:
// name.webp (1000 px wide) and name-sm.webp (520 px), on a transparent background.
// A category or brand that isn't listed here shows one of its product photos instead.
const CATEGORIES = new Set([
  "calibration",
  "civil-equipment",
  "education-research",
  "electrical",
  "fault-testing-diagnostics",
  "hvac-clean-rooms",
  "insulation-resistance-battery",
  "mechanical-maintenance",
  "networking",
  "pharma-health-biomedical",
  "power-energy",
  "renewable-energy",
  "temperature-meters",
  "transformer-relay-testing",
]);

const BRANDS = new Set([
  "amprobe",
  "extech",
  "fluke",
  "hioki",
  "kyoritsu",
  "lutron",
  "mastech",
  "megger",
  "sanwa",
  "testo",
  "uni-t",
  "victor",
  "zenovolt",
]);

const ROOT = "/images/showcase";

/** File name without its ending, or null when there's no ready-made picture. */
export const categoryPicture = (slug: string) =>
  CATEGORIES.has(slug) ? `${ROOT}/categories/${slug}` : null;

export const brandPicture = (slug: string) =>
  BRANDS.has(slug) ? `${ROOT}/brands/${slug}` : null;

export type PagePicture =
  | "about"
  | "activities"
  | "blog"
  | "contact"
  | "gallery"
  | "industries"
  | "products"
  | "quote";

export const pagePicture = (page: PagePicture) => `${ROOT}/pages/${page}`;
