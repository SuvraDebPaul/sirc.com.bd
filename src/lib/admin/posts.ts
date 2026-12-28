// src/lib/admin/posts.ts
// Back-office reads for articles (/admin/posts).
import "server-only";
import { io } from "next/cache";
import { requireStaff } from "@/lib/auth/session";
import { postGaps } from "@/lib/content/gaps";
import { type RichDoc, sanitizeDoc } from "@/lib/content/rich-text";
import { prisma } from "@/lib/prisma";
import type { ContentStatus } from "../../../generated/prisma/client";

/** Every article for the Blog page, newest first, with what each still lacks. */
export async function listPosts() {
  const me = await requireStaff();
  await io();
  const [posts, texts] = await Promise.all([
    prisma.post.findMany({
      orderBy: [
        { publishedAt: { sort: "desc", nulls: "first" } },
        { createdAt: "desc" },
      ],
      select: {
        id: true,
        slug: true,
        title: true,
        excerpt: true,
        category: true,
        tags: true,
        status: true,
        coverImage: true,
        publishedAt: true,
        updatedAt: true,
        readMinutes: true,
      },
    }),
    // Asked of the database, so the texts themselves aren't sent for a list
    prisma.$queryRaw<{ id: string; text: boolean; links: boolean }[]>`
      SELECT id, body::text ~ '"type": "(text|image)"' AS text,
        body::text LIKE '%"/product/%' AS links
      FROM posts`,
  ]);
  const about = new Map(texts.map((t) => [t.id, t]));
  return {
    me,
    rows: posts.map(({ excerpt, ...p }) => ({
      ...p,
      gaps: postGaps({
        summary: excerpt,
        text: about.get(p.id)?.text ?? false,
        cover: p.coverImage,
        productLinks: about.get(p.id)?.links,
      }),
    })),
  };
}

export type PostForEdit = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  author: string;
  coverImage: string | null;
  tags: string[];
  body: RichDoc;
  status: ContentStatus;
  /** YYYY-MM-DD */
  publishedAt: string | null;
  updatedAt: Date;
  readMinutes: number;
};

export async function getPostForEdit(id: string): Promise<PostForEdit | null> {
  await requireStaff();
  await io();
  const p = await prisma.post.findUnique({ where: { id } });
  if (!p) return null;
  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    excerpt: p.excerpt,
    category: p.category,
    author: p.author,
    coverImage: p.coverImage,
    tags: p.tags,
    body: sanitizeDoc(p.body),
    status: p.status,
    publishedAt: p.publishedAt
      ? p.publishedAt.toISOString().slice(0, 10)
      : null,
    updatedAt: p.updatedAt,
    readMinutes: p.readMinutes,
  };
}

/** Categories already in use, offered as suggestions in the form. */
export async function postCategories() {
  const rows = await prisma.post.findMany({
    distinct: ["category"],
    select: { category: true },
    orderBy: { category: "asc" },
  });
  return rows.map((r) => r.category);
}
