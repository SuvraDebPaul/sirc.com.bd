// src/lib/admin/industries.ts
// Back-office reads for industries (/admin/industries).
import "server-only";
import { io } from "next/cache";
import { requireStaff } from "@/lib/auth/session";
import { type Pair, sanitizePairs } from "@/lib/content/pairs";
import { type RichDoc, sanitizeDoc } from "@/lib/content/rich-text";
import { prisma } from "@/lib/prisma";
import type { ContentStatus } from "../../../generated/prisma/client";

export async function listIndustries({
  status,
  q,
}: {
  status?: ContentStatus;
  q?: string;
}) {
  await requireStaff();
  await io();
  const search = q?.trim();
  const where = {
    ...(status ? { status } : {}),
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: "insensitive" as const } },
            { summary: { contains: search, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };
  const [rows, counts] = await Promise.all([
    prisma.industry.findMany({
      where,
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: {
        id: true,
        slug: true,
        name: true,
        icon: true,
        status: true,
        products: true,
        updatedAt: true,
      },
    }),
    prisma.industry.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  return {
    rows,
    counts: Object.fromEntries(
      counts.map((c) => [c.status, c._count._all]),
    ) as Partial<Record<ContentStatus, number>>,
  };
}

export type IndustryForEdit = {
  id: string;
  slug: string;
  name: string;
  icon: string | null;
  summary: string;
  intro: RichDoc;
  needs: Pair[];
  products: string[];
  solutions: string[];
  services: string[];
  highlightTitle: string;
  highlightText: string;
  highlightHref: string;
  storyPost: string | null;
  coverImage: string | null;
  status: ContentStatus;
  updatedAt: Date;
};

export async function getIndustryForEdit(
  id: string,
): Promise<IndustryForEdit | null> {
  await requireStaff();
  await io();
  const i = await prisma.industry.findUnique({ where: { id } });
  if (!i) return null;
  return {
    id: i.id,
    slug: i.slug,
    name: i.name,
    icon: i.icon,
    summary: i.summary,
    intro: sanitizeDoc(i.intro),
    needs: sanitizePairs(i.needs),
    products: i.products,
    solutions: i.solutions,
    services: i.services,
    highlightTitle: i.highlightTitle,
    highlightText: i.highlightText,
    highlightHref: i.highlightHref,
    storyPost: i.storyPost,
    coverImage: i.coverImage,
    status: i.status,
    updatedAt: i.updatedAt,
  };
}

type Choice = { slug: string; name: string; published: boolean };

export type IndustryFormOptions = {
  /** Top-level categories, each followed by its sub-categories. */
  categories: {
    slug: string;
    name: string;
    children: { slug: string; name: string }[];
  }[];
  solutions: Choice[];
  services: Choice[];
  posts: Choice[];
};

/** Choices for the form: products, solution areas, services and articles. */
export async function industryFormOptions(): Promise<IndustryFormOptions> {
  const [categories, solutions, services, posts] = await Promise.all([
    prisma.category.findMany({
      where: { parentId: null },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: {
        slug: true,
        name: true,
        children: {
          orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
          select: { slug: true, name: true },
        },
      },
    }),
    prisma.solution.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { slug: true, name: true, status: true },
    }),
    prisma.service.findMany({
      orderBy: [{ sortOrder: "asc" }, { title: "asc" }],
      select: { slug: true, title: true, status: true },
    }),
    prisma.post.findMany({
      orderBy: [{ status: "desc" }, { title: "asc" }],
      select: { slug: true, title: true, status: true },
    }),
  ]);
  const pub = (s: { status: ContentStatus }) => s.status === "PUBLISHED";
  return {
    categories,
    solutions: solutions.map((s) => ({
      slug: s.slug,
      name: s.name,
      published: pub(s),
    })),
    services: services.map((s) => ({
      slug: s.slug,
      name: s.title,
      published: pub(s),
    })),
    posts: posts.map((p) => ({
      slug: p.slug,
      name: p.title,
      published: pub(p),
    })),
  };
}
