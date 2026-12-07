// src/lib/admin/solutions.ts
// Back-office reads for solution areas (/admin/solutions).
import "server-only";
import { io } from "next/cache";
import { requireStaff } from "@/lib/auth/session";
import { type RichDoc, sanitizeDoc } from "@/lib/content/rich-text";
import { prisma } from "@/lib/prisma";
import type { ContentStatus } from "../../../generated/prisma/client";

export async function listSolutions({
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
            { name: { contains: search, mode: "insensitive" as const } },
            { summary: { contains: search, mode: "insensitive" as const } },
            { services: { has: search } },
          ],
        }
      : {}),
  };
  const [rows, counts] = await Promise.all([
    prisma.solution.findMany({
      where,
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: {
        id: true,
        slug: true,
        name: true,
        icon: true,
        status: true,
        services: true,
        updatedAt: true,
      },
    }),
    prisma.solution.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  return {
    me,
    rows,
    counts: Object.fromEntries(
      counts.map((c) => [c.status, c._count._all]),
    ) as Partial<Record<ContentStatus, number>>,
  };
}

export type SolutionForEdit = {
  id: string;
  slug: string;
  name: string;
  icon: string | null;
  summary: string;
  intro: RichDoc;
  services: string[];
  outcomes: string[];
  productCategories: string[];
  coreService: string | null;
  highlightCategory: string | null;
  highlightText: string;
  storyPost: string | null;
  coverImage: string | null;
  status: ContentStatus;
  updatedAt: Date;
};

export async function getSolutionForEdit(
  id: string,
): Promise<SolutionForEdit | null> {
  await requireStaff();
  await io();
  const s = await prisma.solution.findUnique({ where: { id } });
  if (!s) return null;
  return {
    id: s.id,
    slug: s.slug,
    name: s.name,
    icon: s.icon,
    summary: s.summary,
    intro: sanitizeDoc(s.intro),
    services: s.services,
    outcomes: s.outcomes,
    productCategories: s.productCategories,
    coreService: s.coreService,
    highlightCategory: s.highlightCategory,
    highlightText: s.highlightText,
    storyPost: s.storyPost,
    coverImage: s.coverImage,
    status: s.status,
    updatedAt: s.updatedAt,
  };
}

export type SolutionFormOptions = {
  categories: { slug: string; name: string }[];
  posts: { slug: string; title: string; published: boolean }[];
  services: { slug: string; title: string }[];
};

/** Choices for the form: product categories, articles and core services. */
export async function solutionFormOptions(): Promise<SolutionFormOptions> {
  const [categories, posts, services] = await Promise.all([
    prisma.category.findMany({
      where: { parentId: null },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { slug: true, name: true },
    }),
    prisma.post.findMany({
      orderBy: [{ status: "desc" }, { title: "asc" }],
      select: { slug: true, title: true, status: true },
    }),
    prisma.service.findMany({
      orderBy: [{ sortOrder: "asc" }, { title: "asc" }],
      select: { slug: true, title: true },
    }),
  ]);
  return {
    categories,
    posts: posts.map((p) => ({
      slug: p.slug,
      title: p.title,
      published: p.status === "PUBLISHED",
    })),
    services,
  };
}
