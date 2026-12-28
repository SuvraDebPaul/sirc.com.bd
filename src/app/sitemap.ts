// src/app/sitemap.ts
// /sitemap.xml: every public page search engines should index. Cached and rebuilt when the
// catalogue or any back-office content is saved (same tags as the pages themselves).
import type { MetadataRoute } from "next";
import { cacheLife, cacheTag } from "next/cache";
import { categoryHref, subcategoryHref } from "@/config/catalog-menu";
import { industryHref } from "@/config/menus/industries-menu";
import { solutionHref } from "@/config/menus/solutions-menu";
import { siteConfig } from "@/config/site";
import { getBrands, getCategoryTree } from "@/lib/catalog/data";
import { activityHref, getPublishedActivities } from "@/lib/content/activities";
import { getPublishedAlbums } from "@/lib/content/gallery";
import { getPublishedIndustries } from "@/lib/content/industries";
import { getPublishedPosts } from "@/lib/content/posts";
import { getPublishedServices, serviceHref } from "@/lib/content/services";
import { prisma } from "@/lib/prisma";

type Entry = MetadataRoute.Sitemap[number];

const abs = (path: string) => new URL(path, siteConfig.url).toString();

/** Pages that are always there. Basket, checkout, search and similar are left out. */
const STATIC: [path: string, priority: number][] = [
  ["/", 1],
  ["/products", 0.9],
  ["/solutions", 0.8],
  ["/industries", 0.8],
  ["/blog", 0.7],
  ["/request-quote", 0.6],
  ["/about", 0.5],
  ["/contact", 0.5],
  ["/activities", 0.4],
  ["/returns", 0.2],
  ["/privacy", 0.1],
  ["/terms", 0.1],
];

/** Kept apart, so saving an article doesn't read every product again. */
async function getProductPages() {
  "use cache: remote";
  cacheLife("max");
  cacheTag("catalog");

  return prisma.product.findMany({
    where: { status: "ACTIVE" },
    select: {
      slug: true,
      updatedAt: true,
      brand: { select: { slug: true } },
      category: {
        select: { slug: true, parent: { select: { slug: true } } },
      },
      // The main photo, so product images can show in image search
      images: {
        orderBy: { sortOrder: "asc" },
        take: 1,
        select: { url: true },
      },
    },
    orderBy: { slug: "asc" },
  });
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  "use cache";
  cacheLife("max");
  cacheTag(
    "catalog",
    "posts",
    "solutions",
    "services",
    "industries",
    "activities",
    "gallery",
  );

  const [
    tree,
    brands,
    products,
    posts,
    solutions,
    services,
    industries,
    activities,
    albums,
  ] = await Promise.all([
    getCategoryTree(),
    getBrands(),
    getProductPages(),
    getPublishedPosts(),
    prisma.solution.findMany({
      where: { status: "PUBLISHED" },
      select: { slug: true, coverImage: true, updatedAt: true },
      orderBy: { sortOrder: "asc" },
    }),
    getPublishedServices(),
    getPublishedIndustries(),
    getPublishedActivities(),
    getPublishedAlbums(),
  ]);

  const page = (
    path: string,
    priority: number,
    lastModified?: Date | string,
    images?: string[],
  ): Entry => ({
    url: abs(path),
    priority,
    ...(lastModified ? { lastModified } : {}),
    ...(images?.length ? { images } : {}),
  });

  // A list page changed when the newest product on it did
  const newest = new Map<string, Date>();
  for (const p of products) {
    const top = p.category.parent?.slug;
    for (const path of [
      "/products",
      categoryHref(top ?? p.category.slug),
      ...(top ? [subcategoryHref(top, p.category.slug)] : []),
      ...(p.brand ? [`/brand/${p.brand.slug}`] : []),
    ]) {
      const known = newest.get(path);
      if (!known || known < p.updatedAt) newest.set(path, p.updatedAt);
    }
  }

  return [
    ...STATIC.map(([path, priority]) => page(path, priority, newest.get(path))),
    // Categories with products only: empty ones aren't worth a crawl
    ...tree.flatMap((c) =>
      c.count
        ? [
            page(categoryHref(c.slug), 0.8, newest.get(categoryHref(c.slug))),
            ...c.children
              .filter((s) => s.count)
              .map((s) => {
                const path = subcategoryHref(c.slug, s.slug);
                return page(path, 0.7, newest.get(path));
              }),
          ]
        : [],
    ),
    ...brands.map((b) =>
      page(`/brand/${b.slug}`, 0.6, newest.get(`/brand/${b.slug}`)),
    ),
    ...products.map((p) =>
      page(
        `/product/${p.slug}`,
        0.7,
        p.updatedAt,
        p.images.map((i) => (i.url.startsWith("/") ? abs(i.url) : i.url)),
      ),
    ),
    ...solutions.map((s) =>
      page(
        solutionHref(s.slug),
        0.7,
        s.updatedAt,
        s.coverImage ? [s.coverImage] : [],
      ),
    ),
    ...services.map((s) =>
      page(
        serviceHref(s.slug),
        0.7,
        undefined,
        s.coverImage ? [s.coverImage] : [],
      ),
    ),
    ...industries.map((i) => page(industryHref(i.slug), 0.6)),
    ...posts.map((p) =>
      page(
        `/blog/${p.slug}`,
        0.6,
        p.publishedAt,
        p.coverImage ? [p.coverImage] : [],
      ),
    ),
    ...activities.map((a) =>
      page(
        activityHref(a.slug),
        0.4,
        undefined,
        a.coverImage ? [a.coverImage] : [],
      ),
    ),
    // The gallery is only worth a crawl once it has photos
    ...(albums.length ? [page("/gallery", 0.3)] : []),
  ];
}
