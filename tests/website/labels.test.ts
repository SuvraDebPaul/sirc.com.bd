// tests/website/labels.test.ts
// What a save refreshes on the website. Every page is compared before and after: one that
// shows something else must have been refreshed, and as few others as possible. The free
// plans of the database and the host count every page made again.
import { tags } from "next/cache";
import {
  saveProduct,
  setProductStatus,
} from "@/lib/admin/catalogue/product-actions";
import {
  deleteBrand,
  moveCategory,
  saveBrand,
  saveCategory,
  showOnWebsite,
} from "@/lib/admin/catalogue/taxonomy-actions";
import {
  getBrandCards,
  getBrandNames,
  getBrandProducts,
  getBrands,
  getCatalogStats,
  getCategories,
  getCategoryPicks,
  getCategoryProducts,
  getDirectory,
  getInstrumentsFor,
  getNextCategories,
  getReadyToShip,
} from "@/lib/catalog/data";
import { getHeroSlides } from "@/lib/catalog/hero";
import { getCatalogMenu } from "@/lib/catalog/menu";
import { getProduct, getRelatedProducts } from "@/lib/catalog/product-page";
import { getSearchIndex } from "@/lib/catalog/search";
import { getStoryFor } from "@/lib/content/story";
import { getFrame } from "@/lib/frame";
import { prisma } from "@/lib/prisma";
import { getSiteSettings } from "@/lib/settings";
import { check, form, is, save, test } from "../helpers";
import { labelsOf } from "../stubs/cache";

const labels = tags as unknown as Set<string>;

/* ------------------------------------------------------------- the pages */

type Page = { shows: string; labels: Set<string> };

/** Runs a page's reads: what it shows, and the labels it's saved with. */
async function open(work: () => Promise<unknown>): Promise<Page> {
  const { result, labels } = await labelsOf(work);
  return { shows: JSON.stringify(result), labels };
}

const productPage = async (slug: string) => {
  const product = await getProduct(slug);
  return (
    product && [
      product,
      await getRelatedProducts(product),
      await getStoryFor(product.topSlug),
    ]
  );
};
const categoryPage = async (top: string) => [
  await getCategories([top]),
  await getCategoryProducts(top),
  await getNextCategories(top, 5),
  await getStoryFor(top),
];
const subPage = async (top: string, sub: string) => {
  const products = await getCategoryProducts(top, sub);
  const brands = [...new Set(products.flatMap((p) => p.brand?.slug ?? []))];
  return [
    await getCategories([top]),
    products,
    await getBrandCards(brands.slice(0, 5)),
  ];
};
const brandPage = async (slug: string) => {
  const names = (await getBrandNames()).map((b) => b.slug);
  return [
    await getBrandCards([slug, ...names.filter((n) => n !== slug).slice(0, 5)]),
    await getBrandProducts(slug),
    (await getDirectory()).map((c) => [c.slug, c.name]),
  ];
};

/** The whole website, but only the products of the main categories asked for. */
async function website(tops: string[]) {
  const products = await prisma.product.findMany({
    where: {
      OR: [
        { category: { slug: { in: tops } } },
        { category: { parent: { slug: { in: tops } } } },
      ],
    },
    select: { slug: true },
  });
  const directory = await getDirectory();
  const slugs = directory.map((c) => c.slug);
  // Those asked for, and the ones before them, which show them as "more categories"
  const near = directory.filter((c, i) =>
    [c.slug, slugs[(i + 1) % slugs.length]].some((s) => tops.includes(s)),
  );
  const brands = await prisma.brand.findMany({
    where: {
      OR: [
        { slug: "fluke" },
        { products: { some: { slug: { in: products.map((p) => p.slug) } } } },
      ],
    },
    select: { slug: true },
  });
  const work: [string, () => Promise<unknown>][] = [
    ...products.map(({ slug }): [string, () => Promise<unknown>] => [
      `/product/${slug}`,
      () => productPage(slug),
    ]),
    ...near.map((c): [string, () => Promise<unknown>] => [
      `/category/${c.slug}`,
      () => categoryPage(c.slug),
    ]),
    ...directory
      .filter((c) => tops.includes(c.slug))
      .flatMap((c) =>
        c.children.map((s): [string, () => Promise<unknown>] => [
          `/category/${c.slug}/${s.slug}`,
          () => subPage(c.slug, s.slug),
        ]),
      ),
    ...brands.map((b): [string, () => Promise<unknown>] => [
      `/brand/${b.slug}`,
      () => brandPage(b.slug),
    ]),
    [
      "/",
      async () => [
        await getHeroSlides(),
        await getCategories(),
        await getReadyToShip(8),
        await getBrands(),
        await getCatalogStats(),
        await getCategoryPicks("power-energy", "power-quality-analyzers"),
      ],
    ],
    ["menu", () => getCatalogMenu()],
    // Its order doesn't matter: every search sorts what it finds
    [
      "search",
      async () =>
        (await getSearchIndex()).toSorted((a, b) =>
          a.card.slug.localeCompare(b.card.slug),
        ),
    ],
    ...near.map((c): [string, () => Promise<unknown>] => [
      `instruments for ${c.slug}`,
      () => getInstrumentsFor([], [c.slug]),
    ]),
  ];
  const pages = new Map<string, Page>();
  // A few at a time
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      for (let next = work.shift(); next; next = work.shift())
        pages.set(next[0], await open(next[1]));
    }),
  );
  return pages;
}
/** The website as it was after the last save looked at. */
let last: Awaited<ReturnType<typeof website>> | undefined;

type Change = {
  /** Pages that were refreshed. */
  refreshed: string[];
  /** Pages that show something else than before. */
  changed: string[];
};

/** Does `work` and compares the pages. Everything changed must have been refreshed. */
async function during(
  what: string,
  tops: string[],
  work: () => Promise<unknown>,
  /** Pages that may stay as they were until the website is next published. */
  later: (page: string) => boolean = () => false,
): Promise<Change> {
  const before = last ?? (await website(tops));
  const footer = await getFrame();
  labels.clear();
  const answer = (await work()) as { error?: string; fieldErrors?: unknown };
  check(`${what}: saved`, !answer?.error && !answer?.fieldErrors, answer);
  const saved = new Set(labels);
  const after = await website(tops);
  last = after;

  const refreshed: string[] = [];
  const changed: string[] = [];
  for (const [name, page] of before) {
    const again = [...page.labels].some((l) => saved.has(l));
    if (again) refreshed.push(name);
    if (page.shows === (after.get(name)?.shows ?? "null")) continue;
    changed.push(name);
    if (!again && !later(name)) check(`${what}: ${name} is refreshed`, false);
  }
  // The footer may miss something new until the next time, but never links to nothing
  const works = await getFrame();
  const gone = (["categories", "brands", "services"] as const).some((kind) =>
    footer[kind].some((x) => !works[kind].some((y) => y.slug === x.slug)),
  );
  is(`${what}: footers`, saved.has("frame"), gone);
  return { refreshed, changed };
}
const productPages = (list: string[]) =>
  list.filter((name) => name.startsWith("/product/"));

/* -------------------------------------------------------------- the saves */

/** The product form with everything as it is, but for `changes`. */
async function edit(id: string, changes: Record<string, string> = {}) {
  const p = await prisma.product.findUniqueOrThrow({ where: { id } });
  const text = (v: unknown) => (v == null ? "" : String(v));
  const same = Object.fromEntries(
    Object.entries(p)
      .filter(([, v]) => v === null || typeof v !== "object")
      .map(([k, v]) => [k, text(v)]),
  );
  return save(
    saveProduct(
      {},
      form({
        ...same,
        isFeatured: p.isFeatured ? "on" : undefined,
        features: p.features.join("\n"),
        includes: p.includes.join("\n"),
        accessories: p.accessories.join("\n"),
        specs: JSON.stringify(p.specs ?? []),
        documents: JSON.stringify(p.documents ?? []),
        ...changes,
      }),
    ),
  );
}

test(async () => {
  // Two main categories of a workable size, and a product with neighbours in one
  const sizes = (await getCategories())
    .filter((c) => c.count >= 15 && c.children.length > 1)
    .sort((a, b) => a.count - b.count);
  const [top, other] = sizes.map((c) => c.slug);
  const tops = [top, other];
  const sub = sizes[0].children.toSorted((a, b) => b.count - a.count)[0].slug;
  const product = await prisma.product.findFirstOrThrow({
    where: {
      category: { slug: sub },
      status: "ACTIVE",
      brandId: { not: null },
    },
    include: { brand: true, category: true },
    orderBy: { slug: "asc" },
  });
  const { id, slug } = product;
  const own = `/product/${slug}`;

  // A product page is one of thousands: only labels that are about the page itself
  const { labels: onPage } = await open(async () => [
    await productPage(slug),
    await getFrame(),
    await getSiteSettings(),
  ]);
  const precise =
    /^(product|card|of-brand|of-category|shelf|post-card):|^(frame|settings)$/;
  is(
    "labels on a product page",
    [...onPage].filter((l) => !precise.test(l)),
    [],
  );

  labels.clear();
  await edit(id);
  is("saved without a change: nothing refreshed", [...labels], []);

  const words = await during("description", tops, () =>
    edit(id, { description: "A new description." }),
  );
  is("description: only its own page", words.refreshed, [own]);

  const price = await during("price", tops, () =>
    edit(id, { priceMode: "FIXED", price: "123456", compareAtPrice: "" }),
  );
  check("price: shown on its page", price.changed.includes(own));
  check(
    "price: a handful of product pages",
    productPages(price.refreshed).length <= 14,
    productPages(price.refreshed).length,
  );
  is(
    "price: only its own lists",
    price.refreshed.filter((n) => /^\/(category|brand)\//.test(n)).sort(),
    [
      `/brand/${product.brand?.slug}`,
      `/category/${top}`,
      `/category/${top}/${sub}`,
    ].sort(),
  );

  await during("in stock", tops, () => edit(id, { stockStatus: "IN_STOCK" }));
  await during("name", tops, () => edit(id, { name: "Renamed instrument" }));

  const hidden = await during("hidden", tops, () =>
    setProductStatus(id, "DRAFT"),
  );
  check("hidden: its page is gone", hidden.changed.includes(own));
  check(
    "hidden: a handful of product pages",
    productPages(hidden.refreshed).length <= 14,
  );

  labels.clear();
  await edit(id, { description: "Written while it's a draft." });
  is("a draft: nothing refreshed", [...labels], []);

  // Others show it as a neighbour from the next time the website is published, and the few
  // instruments on a solution's page stay the same good ones
  const neighbour = (page: string) =>
    (page.startsWith("/product/") && page !== own) ||
    page.startsWith("instruments");
  await during("shown", tops, () => setProductStatus(id, "ACTIVE"), neighbour);

  const there = await prisma.category.findFirstOrThrow({
    where: {
      parent: { slug: other },
      products: { some: { status: "ACTIVE" } },
    },
  });
  await during(
    "moved to another category",
    tops,
    () => edit(id, { categoryId: there.id }),
    neighbour,
  );
  await during(
    "new address",
    tops,
    () => edit(id, { slug: "a-new-address" }),
    neighbour,
  );

  // Categories and brands
  const main = await prisma.category.findUniqueOrThrow({
    where: { slug: top },
  });
  const category = (changes: Record<string, string>) =>
    save(
      saveCategory(
        {},
        form({
          id: main.id,
          name: main.name,
          slug: main.slug,
          description: main.description,
          icon: main.icon,
          isActive: "on",
          ...changes,
        }),
      ),
    );
  const renamed = await during("category renamed", tops, () =>
    category({ name: "Another name" }),
  );
  check(
    "category renamed: not the products of others",
    productPages(renamed.refreshed).length <= sizes[0].count,
  );
  await during("category moved up", tops, () => moveCategory(main.id, "up"));
  await during("category hidden", tops, () =>
    showOnWebsite("category", main.id, false),
  );
  await showOnWebsite("category", main.id, true);
  last = undefined;

  const brand = product.brand as NonNullable<typeof product.brand>;
  await during("brand renamed", tops, () =>
    save(
      saveBrand(
        {},
        form({
          id: brand.id,
          name: "Other Brand",
          slug: brand.slug,
          logoUrl: brand.logoUrl,
          isActive: "on",
        }),
      ),
    ),
  );
  await during("brand hidden", tops, () =>
    showOnWebsite("brand", brand.id, false),
  );
  await showOnWebsite("brand", brand.id, true);
  last = undefined;
  const free = await prisma.brand.findFirst({
    where: {
      products: {
        some: {
          status: "ACTIVE",
          category: { parent: { slug: { in: tops } } },
        },
        every: { stockChanges: { none: {} }, serials: { none: {} } },
      },
    },
  });
  if (free)
    await during(
      "brand deleted",
      tops,
      () => deleteBrand(free.id, free.name),
      (page) => page.startsWith("/product/"),
    );
});
