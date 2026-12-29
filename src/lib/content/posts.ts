// src/lib/content/posts.ts
// Published articles for /blog and the menus. Cached until a post is saved, published,
// unpublished or deleted in the back office (the "posts" tag), so the blog stays static.
// What a list shows of an article is also in LISTED (admin/website/content-save.ts): a save that
// changes none of it doesn't refresh the lists.
import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { LivePosts, MenuFeature } from "@/config/menus/menu-features";
import { toSlug } from "@/config/site";
import { label } from "@/lib/catalog/labels";
import { type RichDoc, sanitizeDoc } from "@/lib/content/rich-text";
import {
  ENOUGH_ARTICLES,
  type TopicKind,
  topicNames,
  topicsOf,
} from "@/lib/content/topics";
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

export type TopicPosts = { name: string; posts: PostSummary[] };

/**
 * The published articles of a category or tag, by the address of its page. There are about a
 * hundred of these pages, so each has a label of its own, refreshed when one of its articles
 * is saved, and doesn't read the list of all articles (the "posts" label).
 */
export async function getTopic(
  kind: TopicKind,
  slug: string,
): Promise<TopicPosts | null> {
  "use cache: remote";
  cacheLife("max");
  cacheTag(label.topic(kind, slug));

  const live = { status: "PUBLISHED" } as const;
  const used =
    kind === "category"
      ? await prisma.post.groupBy({ by: ["category"], where: live })
      : await prisma.$queryRaw<{ category: string }[]>`
          SELECT DISTINCT unnest(tags) AS category
          FROM posts WHERE status = 'PUBLISHED'`;
  const names = used.map((u) => u.category).filter((n) => toSlug(n) === slug);
  if (!names.length) return null;
  const rows = await prisma.post.findMany({
    where: {
      ...live,
      ...(kind === "category"
        ? { category: { in: names } }
        : { tags: { hasSome: names } }),
    },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    select: summarySelect,
  });
  const posts = rows.map(toSummary);
  // Spelled in more than one way: as on the newest article
  const name = posts
    .flatMap((p) => topicNames(kind, p))
    .find((n) => names.includes(n));
  return name ? { name, posts } : null;
}

/**
 * The pages made while publishing: every category, and the tags search engines are sent to.
 * The others are made when someone opens them, which keeps publishing inside the free plan.
 */
export async function topicsToMake(kind: TopicKind) {
  const topics = topicsOf(kind, await getPublishedPosts());
  const now =
    kind === "category"
      ? topics
      : topics.filter((t) => t.count >= ENOUGH_ARTICLES);
  // Cache Components needs at least one path; an unknown address simply 404s
  const some = now.length ? now : topics.slice(0, 1);
  return some.length
    ? some.map(({ slug }) => ({ slug }))
    : [{ slug: "coming-soon" }];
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
