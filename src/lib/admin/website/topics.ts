// src/lib/admin/website/topics.ts
// Back-office reads for the blog's categories and tags (/admin/posts/topics).
import "server-only";
import { io } from "next/cache";
import { requireStaff } from "@/lib/auth/session";
import { TOPIC_KINDS, type TopicKind, topicNames } from "@/lib/content/topics";
import { prisma } from "@/lib/prisma";

export type TopicRow = {
  kind: TopicKind;
  name: string;
  /** Articles that have it, and those of them on the website. */
  articles: number;
  live: number;
  /** Title of the newest one. */
  newest: string;
};

/** Every category and tag, as they're written on the articles. */
export async function listTopics() {
  const me = await requireStaff();
  await io();
  const posts = await prisma.post.findMany({
    orderBy: [
      { publishedAt: { sort: "desc", nulls: "last" } },
      { createdAt: "desc" },
    ],
    select: { title: true, status: true, category: true, tags: true },
  });
  const rows = TOPIC_KINDS.flatMap((kind) => {
    const topics = new Map<string, TopicRow>();
    for (const post of posts)
      for (const name of topicNames(kind, post)) {
        const row = topics.get(name) ?? {
          kind,
          name,
          articles: 0,
          live: 0,
          newest: post.title,
        };
        row.articles++;
        if (post.status === "PUBLISHED") row.live++;
        topics.set(name, row);
      }
    return [...topics.values()];
  });
  return { me, rows };
}

/** For the article form: the names in use, the most used first and then by name. */
export async function topicSuggestions(): Promise<Record<TopicKind, string[]>> {
  const { rows } = await listTopics();
  const of = (kind: TopicKind) =>
    rows
      .filter((r) => r.kind === kind)
      .sort((a, b) => b.articles - a.articles || a.name.localeCompare(b.name))
      .map((r) => r.name);
  return { category: of("category").sort(), tag: of("tag") };
}

/** The names in use, apart from those only on the article `except`. */
export async function topicNamesInUse(
  except?: string,
): Promise<Record<TopicKind, string[]>> {
  const posts = await prisma.post.findMany({
    where: except ? { id: { not: except } } : {},
    select: { category: true, tags: true },
  });
  const all = (kind: TopicKind) => [
    ...new Set(posts.flatMap((p) => topicNames(kind, p))),
  ];
  return { category: all("category"), tag: all("tag") };
}
