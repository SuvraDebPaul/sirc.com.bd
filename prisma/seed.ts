// prisma/seed.ts
// Imports the SIRC catalogue from the scraped tools.com.bd data (docs/data/json).
//
//   Preview, no database writes:  pnpm tsx prisma/seed.ts --dry-run
//   Import (adds what's missing):  pnpm prisma db seed
//   Re-import, overwriting:        pnpm tsx prisma/seed.ts --refresh
//
// Safe to re-run: categories/brands are matched by slug, products by `sourceRef`.
// Without --refresh, products that already exist are left alone, so admin edits survive.
import "dotenv/config";
import { readFileSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import {
  type PriceMode,
  PrismaClient,
  type StockStatus,
} from "../generated/prisma/client";
import { catalogMenu } from "../src/config/catalog-menu";
import { toSlug } from "../src/config/site";

const DRY_RUN = process.argv.includes("--dry-run");
const REFRESH = process.argv.includes("--refresh");
const DATA_FILE = "docs/data/json/tools-bd/products.json";

/* ---------- mapping rules ---------- */

/** tools.com.bd top-level slug → our slug in catalog-menu.ts (only where they differ). */
const TOP_ALIASES: Record<string, string> = {
  "insulation-resistance-and-battery": "insulation-resistance-battery",
  "lightning-protection-solution": "lightning-protection",
  "education-research-development": "education-research",
};

/** "tbTop/tbSub" → our sub-category slug, where the wording differs. */
const SUB_ALIASES: Record<string, string> = {
  "calibration/pressure-calibration": "pressure-calibrators",
  "calibration/electrical-calibration": "electrical-calibrators",
  "calibration/process-calibration": "process-calibrators",
  "calibration/flow-calibration": "flow-calibrators",
  "hvac-clean-rooms/flue-gas-analysis": "flue-gas-analysers",
  "civil-equipment/asbuilt-drawing": "as-built-drawing",
  "pharma-health-biomedical/radiation-measurements": "radiation-measurement",
  "pharma-health-biomedical/dosimeters": "radiation-measurement",
  "pharma-health-biomedical/nuclear-power-radiation-monitoring":
    "radiation-measurement",
};

/** Hand tools inside Electrical: excluded (instruments only). */
const EXCLUDED_ELECTRICAL_SUBS = new Set([
  "screwdrivers",
  "precision-pliers",
  "socket-wrenches",
  "crimpers",
  "strippers",
  "hex-key-wrenches",
  "electrical-pliers",
  "punch-down",
  "knife-scissors",
  "soldering",
  "tool-cases",
]);

/* ---------- source data shape (docs/data/json/tools-bd/products.json) ---------- */

type SourceProduct = {
  siteProductId: string;
  slug: string;
  name: string;
  brand: string;
  categoryPath: string[];
  categorySlugs: string[];
  priceBDT: number | null;
  compareAtBDT: number | null;
  stockStatus: string;
  stockQty: number | null;
  image: string;
  gallery: string[];
  specs: { label: string; value: string }[];
  includes: string[];
  accessories: string[];
  documents: string[];
};

type CategoryPlan = {
  slug: string;
  name: string;
  icon: string | null;
  sortOrder: number;
  parentSlug: string | null;
};

/* ---------- helpers ---------- */

/** "Temperature / Humidity Meter" and "Temperature & humidity meters" → same key. */
const matchKey = (text: string) =>
  text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word && word !== "and")
    .map((word) => word.replace(/s$/, ""))
    .join(" ");

/** "Power &  Energy Logger" → "Power & energy logger" (keeps acronyms like LCR, PATs). */
const tidyName = (text: string) =>
  text
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .map((word, i) =>
      i === 0 || /[A-Z].*[A-Z]/.test(word) ? word : word.toLowerCase(),
    )
    .join(" ");

/** Drops the "Accessories: <product>" heading rows the source mixes into the list. */
const cleanList = (items: string[] = []) => [
  ...new Set(
    items
      .map((item) => item.replace(/\s+/g, " ").trim())
      .filter((item) => item && !/^accessories:/i.test(item)),
  ),
];

/** PDF links → [{ title, url }]; the title comes from the file name when it is readable. */
const toDocuments = (urls: string[] = []) =>
  urls.map((url, i) => {
    const file = decodeURIComponent(url.split("/").pop() ?? "")
      .replace(/\.pdf$/i, "")
      .replace(/^[0-9a-f-]{20,}_?/i, "")
      .replace(/[_-]+/g, " ")
      .trim();
    // Hash- or code-like names ("2685992 en A W") fall back to a generic title
    const readable = /[a-z]{4,}/i.test(file) && !/^original file$/i.test(file);
    return { title: readable ? file : `Product document ${i + 1}`, url };
  });

const stockStatus = (text: string): StockStatus => {
  const value = text.trim().toLowerCase();
  if (value === "in stock") return "IN_STOCK";
  if (value === "out of stock") return "OUT_OF_STOCK";
  return "ON_ORDER";
};

/* ---------- 1. plan categories (catalog-menu.ts is the source of truth) ---------- */

const categories = new Map<string, CategoryPlan>();

catalogMenu.forEach((top, i) => {
  categories.set(top.slug, {
    slug: top.slug,
    name: top.name,
    icon: top.icon.displayName ?? null,
    sortOrder: i,
    parentSlug: null,
  });
  top.subcategories.forEach((sub, j) => {
    categories.set(sub.slug, {
      slug: sub.slug,
      name: sub.name,
      icon: null,
      sortOrder: j,
      parentSlug: top.slug,
    });
  });
});

/** Returns our category slug for a product, or null if it is outside our catalogue. */
function resolveCategory(product: SourceProduct): string | null {
  const [tbTop, tbSub] = product.categorySlugs;
  if (!tbTop) return null;

  const top = catalogMenu.find((c) => c.slug === (TOP_ALIASES[tbTop] ?? tbTop));
  if (!top) return null; // not one of our 15 categories
  if (!tbSub) return top.slug; // filed directly under the top level
  if (top.slug === "electrical" && EXCLUDED_ELECTRICAL_SUBS.has(tbSub)) {
    return null;
  }

  const alias = SUB_ALIASES[`${tbTop}/${tbSub}`];
  if (alias) return alias;

  const tbName = product.categoryPath[1] ?? tbSub;
  const menuSub = top.subcategories.find(
    (s) => s.slug === tbSub || matchKey(s.name) === matchKey(tbName),
  );
  if (menuSub) return menuSub.slug;

  // Not in the menu: create it, under this top-level category.
  let slug = toSlug(tidyName(tbName));
  const existing = categories.get(slug);
  if (existing && existing.parentSlug !== top.slug)
    slug = `${top.slug}-${slug}`;
  if (!categories.has(slug)) {
    categories.set(slug, {
      slug,
      name: tidyName(tbName),
      icon: null,
      sortOrder: 100 + top.subcategories.length,
      parentSlug: top.slug,
    });
  }
  return slug;
}

/* ---------- 2. plan products ---------- */

const source: SourceProduct[] = JSON.parse(readFileSync(DATA_FILE, "utf8"));

/** tools.com.bd lists a few products twice; give the second one a unique URL. */
const usedSlugs = new Set<string>();
const uniqueSlug = (raw: string, id: string) => {
  let slug = toSlug(raw);
  if (usedSlugs.has(slug)) slug = `${slug}-${id}`;
  usedSlugs.add(slug);
  return slug;
};

const products = source.flatMap((p) => {
  const categorySlug = resolveCategory(p);
  if (!categorySlug) return [];

  const price = p.priceBDT ?? null;
  const images = [...new Set([p.image, ...p.gallery].filter(Boolean))];

  return [
    {
      sourceRef: `tb:${p.siteProductId}`,
      slug: uniqueSlug(p.slug, p.siteProductId),
      name: p.name.trim(),
      brandName: p.brand.trim() || null,
      categorySlug,
      status: "ACTIVE" as const,
      priceMode: (price ? "FIXED" : "QUOTE") as PriceMode,
      price,
      compareAtPrice: p.compareAtBDT ?? null,
      stockStatus: stockStatus(p.stockStatus),
      stockQty: p.stockQty ?? null,
      specs: p.specs,
      includes: p.includes,
      accessories: cleanList(p.accessories),
      documents: toDocuments(p.documents),
      // Links to the tools.com.bd photos; run `pnpm images:copy` afterwards to move them to Cloudinary.
      images: images.map((url, sortOrder) => ({ url, alt: p.name, sortOrder })),
    },
  ];
});

const brandNames = [
  ...new Set(products.flatMap((p) => (p.brandName ? [p.brandName] : []))),
].sort();

/* ---------- 3. report ---------- */

const perTop = new Map<string, number>();
for (const p of products) {
  const plan = categories.get(p.categorySlug);
  const topSlug = plan?.parentSlug ?? p.categorySlug;
  perTop.set(topSlug, (perTop.get(topSlug) ?? 0) + 1);
}
const slugCounts = new Map<string, number>();
for (const p of products)
  slugCounts.set(p.slug, (slugCounts.get(p.slug) ?? 0) + 1);

console.log(`Products:   ${products.length}`);
console.log(`  priced:   ${products.filter((p) => p.price).length}`);
console.log(`  images:   ${products.reduce((n, p) => n + p.images.length, 0)}`);
console.log(
  `  duplicate slugs: ${[...slugCounts.values()].filter((n) => n > 1).length}`,
);
console.log(`Categories: ${categories.size} (top ${catalogMenu.length})`);
console.log(`Brands:     ${brandNames.length}`);
for (const top of catalogMenu) {
  console.log(`  ${top.name.padEnd(36)} ${perTop.get(top.slug) ?? 0}`);
}
const emptyMenuSubs = catalogMenu.flatMap((top) =>
  top.subcategories
    .filter((s) => !products.some((p) => p.categorySlug === s.slug))
    .map((s) => `${top.slug}/${s.slug}`),
);
console.log(
  `Menu sub-categories with no products: ${emptyMenuSubs.join(", ") || "none"}`,
);
const menuSlugs = new Set(
  catalogMenu.flatMap((t) => [t.slug, ...t.subcategories.map((s) => s.slug)]),
);
const extra = [...categories.values()].filter((c) => !menuSlugs.has(c.slug));
console.log(`Extra sub-categories (not in the menu): ${extra.length}`);
for (const c of extra) console.log(`  ${c.parentSlug}/${c.slug}  "${c.name}"`);

if (DRY_RUN) {
  console.log("\nDry run: nothing written.");
  process.exit(0);
}

/* ---------- 4. write ---------- */

const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
  }),
});

async function main() {
  // Categories: top levels first, so sub-categories can point at their parent.
  const categoryIds = new Map<string, string>();
  const ordered = [...categories.values()].sort(
    (a, b) => Number(a.parentSlug !== null) - Number(b.parentSlug !== null),
  );
  for (const c of ordered) {
    const parentId = c.parentSlug ? categoryIds.get(c.parentSlug) : null;
    const data = {
      name: c.name,
      icon: c.icon,
      sortOrder: c.sortOrder,
      parentId: parentId ?? null,
    };
    const row = await prisma.category.upsert({
      where: { slug: c.slug },
      create: { slug: c.slug, ...data },
      update: data,
    });
    categoryIds.set(c.slug, row.id);
  }
  console.log(`✓ ${categoryIds.size} categories`);

  const brandIds = new Map<string, string>();
  for (const name of brandNames) {
    const slug = toSlug(name);
    const row = await prisma.brand.upsert({
      where: { slug },
      create: { name, slug },
      update: { name },
    });
    brandIds.set(name, row.id);
  }
  console.log(`✓ ${brandIds.size} brands`);

  // Products: 10 at a time; each upsert writes the product and its images together.
  let done = 0;
  for (let i = 0; i < products.length; i += 10) {
    const batch = products.slice(i, i + 10);
    await Promise.all(
      batch.map(({ brandName, categorySlug, images, ...p }) => {
        const data = {
          ...p,
          categoryId: categoryIds.get(categorySlug) as string,
          brandId: brandName ? (brandIds.get(brandName) ?? null) : null,
        };
        return prisma.product.upsert({
          where: { sourceRef: p.sourceRef },
          create: { ...data, images: { create: images } },
          update: REFRESH
            ? { ...data, images: { deleteMany: {}, create: images } }
            : {},
        });
      }),
    );
    done += batch.length;
    if (done % 200 === 0 || done === products.length) {
      console.log(`  products ${done}/${products.length}`);
    }
  }
  console.log("✓ Import finished");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
