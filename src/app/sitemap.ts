// src/app/sitemap.ts
// /sitemap.xml: every public page search engines should index. Cached and rebuilt when the
// catalogue or any back-office content is saved (same tags as the pages themselves).
import type { MetadataRoute } from "next";
import { cacheLife, cacheTag } from "next/cache";
import { categoryHref, subcategoryHref } from "@/config/catalog-menu";
import { industryHref } from "@/config/menus/industries-menu";
import { solutionHref } from "@/config/menus/solutions-menu";
import { siteConfig } from "@/config/site";
import { getBrandNames, getDirectory } from "@/lib/catalog/data";
import { label } from "@/lib/catalog/labels";
import { readProductPages } from "@/lib/catalog/rows";
import { activityHref, getPublishedActivities } from "@/lib/content/activities";
import { getPublishedAlbums } from "@/lib/content/gallery";
import { getPublishedIndustries } from "@/lib/content/industries";
import { getPublishedPosts } from "@/lib/content/posts";
import { getPublishedServices, serviceHref } from "@/lib/content/services";
import { ENOUGH_ARTICLES, TOPIC_KINDS, topicsOf } from "@/lib/content/topics";
import { webUrl } from "@/lib/images/cloudinary-url";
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

/**
 * Kept apart, so saving an article doesn't read every product again. Refreshed once a night
 * (api/cron/backup), not with every save: it lists every product.
 */
async function getProductPages() {
  "use cache: remote";
  cacheLife("max");
  cacheTag(label.sitemap);

  return readProductPages();
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  "use cache";
  cacheLife("max");
  cacheTag(
    "posts",
    "solutions",
    "services",
    "industries",
    "activities",
    "gallery",
  );

  const [
    directory,
    brands,
    products,
    posts,
    solutions,
    services,
    industries,
    activities,
    albums,
  ] = await Promise.all([
    getDirectory(),
    getBrandNames(),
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
    for (const path of [
      "/products",
      categoryHref(p.top ?? p.category),
      ...(p.top ? [subcategoryHref(p.top, p.category)] : []),
      ...(p.brand ? [`/brand/${p.brand}`] : []),
    ]) {
      const known = newest.get(path);
      if (!known || known < p.updatedAt) newest.set(path, p.updatedAt);
    }
  }

  return [
    ...STATIC.map(([path, priority]) => page(path, priority, newest.get(path))),
    // Categories with products only: empty ones aren't worth a crawl
    ...directory.flatMap((c) => [
      page(categoryHref(c.slug), 0.8, newest.get(categoryHref(c.slug))),
      ...c.children.map((s) => {
        const path = subcategoryHref(c.slug, s.slug);
        return page(path, 0.7, newest.get(path));
      }),
    ]),
    ...brands.map((b) =>
      page(`/brand/${b.slug}`, 0.6, newest.get(`/brand/${b.slug}`)),
    ),
    ...products.map((p) =>
      page(
        `/product/${p.slug}`,
        0.7,
        p.updatedAt,
        // The main photo, so product images can show in image search
        p.image
          ? [p.image.startsWith("/") ? abs(p.image) : webUrl(p.image)]
          : [],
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
    // Categories and tags with enough articles; the others ask not to be listed
    ...TOPIC_KINDS.flatMap((kind) =>
      topicsOf(kind, posts)
        .filter((t) => t.count >= ENOUGH_ARTICLES)
        .map((t) => page(`/blog/${kind}/${t.slug}`, 0.4)),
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
