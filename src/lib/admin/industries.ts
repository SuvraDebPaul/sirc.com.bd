// src/lib/admin/industries.ts
// Back-office reads for industries (/admin/industries).
import "server-only";
import { io } from "next/cache";
import { requireStaff } from "@/lib/auth/session";
import { industryGaps } from "@/lib/content/gaps";
import { type Pair, sanitizePairs } from "@/lib/content/pairs";
import { type RichDoc, sanitizeDoc } from "@/lib/content/rich-text";
import { prisma } from "@/lib/prisma";
import type { ContentStatus } from "../../../generated/prisma/client";

/** Every industry in the order of the menu, with what each still lacks. */
export async function listIndustries() {
  const me = await requireStaff();
  await io();
  const [industries, texts, posts] = await Promise.all([
    prisma.industry.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      omit: { intro: true },
    }),
    // Asked of the database, so the texts themselves aren't sent for a list
    prisma.$queryRaw<{ id: string; text: boolean }[]>`
      SELECT id, intro::text ~ '"type": "(text|image)"' AS text FROM industries`,
    prisma.post.findMany({
      where: { status: "PUBLISHED" },
      select: { slug: true },
    }),
  ]);
  const written = new Set(texts.filter((t) => t.text).map((t) => t.id));
  const guides = new Set(posts.map((p) => p.slug));
  return {
    me,
    rows: industries.map((i) => {
      const needs = sanitizePairs(i.needs);
      return {
        id: i.id,
        slug: i.slug,
        name: i.name,
        summary: i.summary,
        status: i.status,
        needs,
        products: i.products,
        coverImage: i.coverImage,
        gaps: industryGaps({
          summary: i.summary,
          text: written.has(i.id),
          needs: needs.length,
          instruments: i.products.length,
          areas: i.solutions.length,
          services: i.services.length,
          cover: i.coverImage,
          guide: i.storyPost && guides.has(i.storyPost),
        }),
      };
    }),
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
  posts: { slug: string; title: string; published: boolean }[];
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
      title: p.title,
      published: pub(p),
    })),
  };
}
