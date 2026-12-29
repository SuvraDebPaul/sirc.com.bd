// src/lib/catalog/labels.ts
// The labels (cache tags) on everything the website reads from the catalogue. A saved page
// carries the labels of all it read, and is made again after a save refreshes one of them.
//
// The free plans of the database and the host both count this work, and the ~2,150 product
// pages are most of it. So a product page carries only labels that say something about the page
// itself, and never one that changes with every save. The rule when reading more on a product
// page: only functions from product-page.ts and lib/frame.ts, whose labels are listed here as
// "product page".
//
// What a save refreshes is worked out in lib/admin/catalogue/storefront.ts, and tested in
// tests/website/labels.test.ts.

export const label = {
  /** Every list and count. A category or brand was added, changed, moved or removed. */
  catalog: "catalog",
  /** Which categories have products, with their names. */
  directory: "directory",
  /** Which brands have products, with their names. */
  brandNames: "brand-names",
  /** The brand wall: every brand with its count, logo and photo. */
  brands: "brands",
  /** How many products, brands and categories there are. */
  stats: "stats",
  /** The "Ready to ship" shelf. */
  featured: "featured",
  hero: "hero",
  sitemap: "sitemap",

  /** The products of a sub-category, or those filed directly in a main category. */
  list: (top: string, sub?: string | null) =>
    sub ? `category:${top}/${sub}` : `category:${top}`,
  /** A main category's own numbers, photos and description, with its sub-categories. */
  counts: (top: string) => `counts:${top}`,
  /** A brand's products. */
  brand: (slug: string) => `brand:${slug}`,
  /** A brand's name, logo and photo. */
  brandCard: (slug: string) => `brand-card:${slug}`,
  /** A main category's part of the search list. */
  search: (top: string) => `search:${top}`,

  /** Product page: everything on it about the product itself. */
  product: (slug: string) => `product:${slug}`,
  /** Product page: a product shown small elsewhere (name, price, stock, first photo). */
  card: (slug: string) => `card:${slug}`,
  /** Product page: the brand's name and address are on it. */
  ofBrand: (slug: string) => `of-brand:${slug}`,
  /** Product page: the category's name and address are on it. */
  ofCategory: (slug: string) => `of-category:${slug}`,
  /** Product page: who stands next to whom in a main category. */
  shelf: (top: string) => `shelf:${top}`,
  /** Product page: whether an article is published, and its cover. */
  postCard: (slug: string) => `post-card:${slug}`,
  /** The page of a blog category or tag. */
  topic: (kind: "category" | "tag", slug: string) => `post-${kind}:${slug}`,
  /** Every page: the links in the footer. */
  frame: "frame",
  /** Every page: phone, address and the other public settings. */
  settings: "settings",
};
