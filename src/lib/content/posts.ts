// src/lib/content/posts.ts
// Published articles for /blog and the menus. Cached until a post is saved, published,
// unpublished or deleted in the back office (the "posts" tag), so the blog stays static.
import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { LivePosts, MenuFeature } from "@/config/menus/menu-features";
import { type RichDoc, sanitizeDoc } from "@/lib/content/rich-text";
import { prisma } from "@/lib/prisma";

export type PostSummary = {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  author: string;
  coverImage: string | null;
  tags: string[];
  readMinutes: number;
  /** YYYY-MM-DD */
  publishedAt: string;
};

export type PostDetail = PostSummary & { body: RichDoc; updatedAt: string };

const summarySelect = {
  slug: true,
  title: true,
  excerpt: true,
  category: true,
  author: true,
  coverImage: true,
  tags: true,
  readMinutes: true,
  publishedAt: true,
  createdAt: true,
} as const;

const day = (d: Date) => d.toISOString().slice(0, 10);

const toSummary = (p: {
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  author: string;
  coverImage: string | null;
  tags: string[];
  readMinutes: number;
  publishedAt: Date | null;
  createdAt: Date;
}): PostSummary => ({
  slug: p.slug,
  title: p.title,
  excerpt: p.excerpt,
  category: p.category,
  author: p.author,
  coverImage: p.coverImage,
  tags: p.tags,
  readMinutes: p.readMinutes,
  publishedAt: day(p.publishedAt ?? p.createdAt),
});

/** Published posts, newest first (no bodies). */
export async function getPublishedPosts(): Promise<PostSummary[]> {
  "use cache: remote";
  cacheLife("max");
  cacheTag("posts");

  const rows = await prisma.post.findMany({
    where: { status: "PUBLISHED" },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    select: summarySelect,
  });
  return rows.map(toSummary);
}

export async function getPublishedPost(
  slug: string,
): Promise<PostDetail | null> {
  "use cache: remote";
  cacheLife("max");
  cacheTag("posts", `post:${slug}`);

  const p = await prisma.post.findFirst({
    where: { slug, status: "PUBLISHED" },
    select: { ...summarySelect, body: true, updatedAt: true },
  });
  if (!p) return null;
  return {
    ...toSummary(p),
    body: sanitizeDoc(p.body),
    updatedAt: p.updatedAt.toISOString(),
  };
}

/** What menu cards need: which posts are published, their covers, and the newest few. */
export async function getLivePosts(): Promise<LivePosts> {
  const posts = await getPublishedPosts();
  return {
    covers: Object.fromEntries(posts.map((p) => [p.slug, p.coverImage])),
    latest: posts.slice(0, 5).map(({ slug, title, category, readMinutes }) => ({
      slug,
      title,
      category,
      readMinutes,
    })),
  };
}

/**
 * "Guide" cards for the articles that are published, keyed by post slug. Callers cache
 * with the "posts" tag too, so a card appears once its article is published.
 */
export async function guideCardsFor(
  slugs: (string | null)[],
): Promise<Map<string, MenuFeature>> {
  const wanted = [...new Set(slugs.filter((s): s is string => Boolean(s)))];
  if (!wanted.length) return new Map();
  const posts = await prisma.post.findMany({
    where: { slug: { in: wanted }, status: "PUBLISHED" },
    select: { slug: true, title: true, category: true, readMinutes: true },
  });
  return new Map(
    posts.map((p) => [
      p.slug,
      {
        kind: "Guide",
        title: p.title,
        description: `${p.category} · ${p.readMinutes} min read`,
        href: `/blog/${p.slug}`,
      },
    ]),
  );
}
