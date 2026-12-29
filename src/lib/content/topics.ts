// src/lib/content/topics.ts
// The blog's topics: the category and the tags written on each article. They have no table
// of their own. A topic is there as long as an article has it, and its page's address is
// made from its name.
import { toSlug } from "@/config/site";

export const TOPIC_KINDS = ["category", "tag"] as const;
export type TopicKind = (typeof TOPIC_KINDS)[number];

/** Longest name, as the article form takes it. */
export const TOPIC_MAX: Record<TopicKind, number> = { category: 40, tag: 30 };

/**
 * Search engines are only sent to topics with at least this many articles: a page with one
 * or two says nothing its articles don't, and many such pages count against a website.
 */
export const ENOUGH_ARTICLES = 3;

type Sorted = { category: string; tags: string[] };

export const topicNames = (kind: TopicKind, post: Sorted) =>
  kind === "category" ? [post.category] : post.tags;

/** Null for a name without a letter or number to make an address of. */
export const topicPath = (kind: TopicKind, name: string) => {
  const slug = toSlug(name);
  return slug ? `/blog/${kind}/${slug}` : null;
};

export type Topic = { slug: string; name: string; count: number };

/** Those on these articles, most used first. Names with the same address are one topic. */
export function topicsOf(kind: TopicKind, posts: Sorted[]): Topic[] {
  const topics = new Map<string, Topic>();
  for (const post of posts) {
    const here = new Map(topicNames(kind, post).map((n) => [toSlug(n), n]));
    for (const [slug, name] of here) {
      if (!slug) continue;
      const known = topics.get(slug);
      if (known) known.count++;
      else topics.set(slug, { slug, name, count: 1 });
    }
  }
  return [...topics.values()].sort(
    (a, b) => b.count - a.count || a.name.localeCompare(b.name),
  );
}

/** The spelling that's in use already: "earthing" becomes "Earthing". */
export const knownSpelling = (name: string, known: string[]) =>
  known.includes(name)
    ? name
    : (known.find((k) => toSlug(k) === toSlug(name) && toSlug(k)) ?? name);
