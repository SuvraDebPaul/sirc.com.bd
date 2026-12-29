// src/lib/catalog/types.ts
// Plain, serialisable shapes the storefront works with. Pages never see Prisma models,
// so client components can receive these as props.

export type PriceMode = "FIXED" | "QUOTE";
export type StockStatus = "IN_STOCK" | "OUT_OF_STOCK" | "ON_ORDER";

export type Ref = { name: string; slug: string };

/** The slim product used in grids. Keep it small: a category page ships hundreds of these. */
export type ProductCard = {
  slug: string;
  name: string;
  brand: Ref | null;
  /** The leaf category the product sits in (usually a sub-category). */
  category: Ref;
  /** Top-level category slug (same as category.slug when the product sits on a top level). */
  topSlug: string;
  priceMode: PriceMode;
  price: number | null;
  compareAtPrice: number | null;
  stockStatus: StockStatus;
  image: string | null;
};

export type SpecRow = { label: string; value: string };

/** `url` is empty while the file is not uploaded yet (listed by name, sent on request). */
export type ProductDocument = { title: string; url: string };

export type ProductDetail = ProductCard & {
  model: string | null;
  sku: string | null;
  summary: string | null;
  description: string | null;
  specs: SpecRow[];
  /** Selling points; empty until written (the page then derives bullets from specs). */
  features: string[];
  includes: string[];
  accessories: string[];
  documents: ProductDocument[];
  warrantyMonths: number | null;
  countryOfOrigin: string | null;
  images: { url: string; alt: string }[];
  /** Breadcrumb trail: top category first, then the sub-category (if any). */
  trail: Ref[];
  /** The brand was taken off the website, so it has no page to link to. */
  brandHidden: boolean;
  /** Where it's filed (ids), to find its neighbours. */
  place: { category: string; brand: string | null };
};

export type CategoryNode = Ref & {
  description: string | null;
  /** Active products in this category, including its sub-categories. */
  count: number;
  children: (Ref & { count: number; photo: string | null })[];
  /** A product photo that stands for the category; null when none has one. */
  photo: string | null;
};

export type BrandSummary = Ref & {
  count: number;
  /** Uploaded or linked logo; null shows the brand's initials. */
  logo: string | null;
  /** A product photo that stands for the brand. */
  photo: string | null;
};
