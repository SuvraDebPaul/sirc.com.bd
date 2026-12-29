// src/lib/content/story.ts
// The article that helps choose in a category, for the card on its pages and its products'
// pages. These are thousands of pages, so each article has a small label of its own, refreshed
// when its cover or address changes or it's published or taken off, not with every save.
import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import {
  fallbackFeatures,
  featuresFor,
  resolveStory,
} from "@/config/menus/menu-features";
import { label } from "@/lib/catalog/labels";
import { prisma } from "@/lib/prisma";

const BLOG = "/blog/";

/** Its cover, or null when it isn't published. */
async function getPostCard(slug: string) {
  "use cache: remote";
  cacheLife("max");
  cacheTag(label.postCard(slug));

  return prisma.post.findFirst({
    where: { slug, status: "PUBLISHED" },
    select: { slug: true, coverImage: true },
  });
}

export async function getStoryFor(topSlug: string) {
  const { story } = featuresFor(topSlug);
  const slugs = [story, fallbackFeatures.story]
    .filter((s) => s.href.startsWith(BLOG))
    .map((s) => s.href.slice(BLOG.length));
  const posts = await Promise.all([...new Set(slugs)].map(getPostCard));
  return resolveStory(story, {
    covers: Object.fromEntries(
      posts.filter((p) => p !== null).map((p) => [p.slug, p.coverImage]),
    ),
    latest: [],
  });
}
