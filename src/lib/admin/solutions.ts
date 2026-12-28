// src/lib/admin/solutions.ts
// Back-office reads for solution areas (/admin/solutions).
import "server-only";
import { io } from "next/cache";
import { requireStaff } from "@/lib/auth/session";
import { solutionGaps } from "@/lib/content/gaps";
import { type RichDoc, sanitizeDoc } from "@/lib/content/rich-text";
import { prisma } from "@/lib/prisma";
import type { ContentStatus } from "../../../generated/prisma/client";

/** Every solution area in the order of the menu, with what each still lacks. */
export async function listSolutions() {
  const me = await requireStaff();
  await io();
  const [solutions, texts, posts] = await Promise.all([
    prisma.solution.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: {
        id: true,
        slug: true,
        name: true,
        summary: true,
        status: true,
        services: true,
        outcomes: true,
        productCategories: true,
        storyPost: true,
        coverImage: true,
        updatedAt: true,
      },
    }),
    // Asked of the database, so the texts themselves aren't sent for a list
    prisma.$queryRaw<{ id: string; text: boolean }[]>`
      SELECT id, intro::text ~ '"type": "(text|image)"' AS text FROM solutions`,
    prisma.post.findMany({
      where: { status: "PUBLISHED" },
      select: { slug: true },
    }),
  ]);
  const written = new Set(texts.filter((t) => t.text).map((t) => t.id));
  const guides = new Set(posts.map((p) => p.slug));
  return {
    me,
    rows: solutions.map((s) => ({
      id: s.id,
      slug: s.slug,
      name: s.name,
      status: s.status,
      services: s.services,
      coverImage: s.coverImage,
      updatedAt: s.updatedAt,
      gaps: solutionGaps({
        summary: s.summary,
        text: written.has(s.id),
        jobs: s.services.length,
        outcomes: s.outcomes.length,
        cover: s.coverImage,
        instruments: s.productCategories.length,
        guide: s.storyPost && guides.has(s.storyPost),
      }),
    })),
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
