// src/lib/admin/posts.ts
// Back-office reads for articles (/admin/posts).
import "server-only";
import { io } from "next/cache";
import { requireStaff } from "@/lib/auth/session";
import { type RichDoc, sanitizeDoc } from "@/lib/content/rich-text";
import { prisma } from "@/lib/prisma";
import type { ContentStatus } from "../../../generated/prisma/client";

export const POST_STATUSES = ["PUBLISHED", "DRAFT"] as const;
export const postStatusName: Record<ContentStatus, string> = {
  PUBLISHED: "Published",
  DRAFT: "Draft",
};

export async function listPosts({
  status,
  q,
}: {
  status?: ContentStatus;
  q?: string;
}) {
  const me = await requireStaff();
  await io();
  const search = q?.trim();
  const where = {
    ...(status ? { status } : {}),
    ...(search
      ? {
          OR: [
            { title: { contains: search, mode: "insensitive" as const } },
            { category: { contains: search, mode: "insensitive" as const } },
            { tags: { has: search } },
          ],
        }
      : {}),
  };
  const [rows, counts] = await Promise.all([
    prisma.post.findMany({
      where,
      orderBy: [{ updatedAt: "desc" }],
      select: {
        id: true,
        slug: true,
        title: true,
        category: true,
        status: true,
        publishedAt: true,
        updatedAt: true,
        readMinutes: true,
      },
    }),
    prisma.post.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  return {
    me,
    rows,
    counts: Object.fromEntries(
      counts.map((c) => [c.status, c._count._all]),
    ) as Partial<Record<ContentStatus, number>>,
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
