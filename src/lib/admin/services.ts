// src/lib/admin/services.ts
// Back-office reads for core services (/admin/services).
import "server-only";
import { io } from "next/cache";
import { requireStaff } from "@/lib/auth/session";
import { serviceGaps } from "@/lib/content/gaps";
import { type Pair, sanitizePairs } from "@/lib/content/pairs";
import { type RichDoc, sanitizeDoc } from "@/lib/content/rich-text";
import { prisma } from "@/lib/prisma";
import type { ContentStatus } from "../../../generated/prisma/client";

/** Every service in the order of the website, with what each still lacks. */
export async function listServices() {
  const me = await requireStaff();
  await io();
  const [services, texts] = await Promise.all([
    prisma.service.findMany({
      orderBy: [{ sortOrder: "asc" }, { title: "asc" }],
      omit: { overview: true },
    }),
    // Asked of the database, so the texts themselves aren't sent for a list
    prisma.$queryRaw<{ id: string; text: boolean }[]>`
      SELECT id, overview::text ~ '"type": "(text|image)"' AS text FROM services`,
  ]);
  const written = new Set(texts.filter((t) => t.text).map((t) => t.id));
  return {
    me,
    rows: services.map((s) => {
      const steps = sanitizePairs(s.process);
      const questions = sanitizePairs(s.faqs);
      return {
        id: s.id,
        slug: s.slug,
        title: s.title,
        summary: s.summary,
        status: s.status,
        scope: s.scope,
        questions,
        coverImage: s.coverImage,
        gaps: serviceGaps({
          summary: s.summary,
          text: written.has(s.id),
          scope: s.scope.length,
          receives: s.deliverables.length,
          steps: steps.length,
          questions: questions.length,
          cover: s.coverImage,
          instruments: s.productCategories.length,
          areas: s.solutions.length,
        }),
      };
    }),
  };
}

export type ServiceForEdit = {
  id: string;
  slug: string;
  title: string;
  icon: string | null;
  summary: string;
  overview: RichDoc;
  scope: string[];
  deliverables: string[];
  process: Pair[];
  faqs: Pair[];
  productCategories: string[];
  solutions: string[];
  coverImage: string | null;
  status: ContentStatus;
  updatedAt: Date;
};

export async function getServiceForEdit(
  id: string,
): Promise<ServiceForEdit | null> {
  await requireStaff();
  await io();
  const s = await prisma.service.findUnique({ where: { id } });
  if (!s) return null;
  return {
    id: s.id,
    slug: s.slug,
    title: s.title,
    icon: s.icon,
    summary: s.summary,
    overview: sanitizeDoc(s.overview),
    scope: s.scope,
    deliverables: s.deliverables,
    process: sanitizePairs(s.process),
    faqs: sanitizePairs(s.faqs),
    productCategories: s.productCategories,
    solutions: s.solutions,
    coverImage: s.coverImage,
    status: s.status,
    updatedAt: s.updatedAt,
  };
}

export type ServiceFormOptions = {
  categories: { slug: string; name: string }[];
  solutions: { slug: string; name: string; published: boolean }[];
};

/** Choices for the form: product categories and solution areas. */
export async function serviceFormOptions(): Promise<ServiceFormOptions> {
  const [categories, solutions] = await Promise.all([
    prisma.category.findMany({
      where: { parentId: null },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { slug: true, name: true },
    }),
    prisma.solution.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { slug: true, name: true, status: true },
    }),
  ]);
  return {
    categories,
    solutions: solutions.map((s) => ({
      slug: s.slug,
      name: s.name,
      published: s.status === "PUBLISHED",
    })),
  };
}
