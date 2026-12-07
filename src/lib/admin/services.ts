// src/lib/admin/services.ts
// Back-office reads for core services (/admin/services).
import "server-only";
import { io } from "next/cache";
import { requireStaff } from "@/lib/auth/session";
import { type Pair, sanitizePairs } from "@/lib/content/pairs";
import { type RichDoc, sanitizeDoc } from "@/lib/content/rich-text";
import { prisma } from "@/lib/prisma";
import type { ContentStatus } from "../../../generated/prisma/client";

const countsOf = (
  counts: { status: ContentStatus; _count: { _all: number } }[],
) =>
  Object.fromEntries(counts.map((c) => [c.status, c._count._all])) as Partial<
    Record<ContentStatus, number>
  >;

export async function listServices({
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
            { title: { contains: search, mode: "insensitive" as const } },
            { summary: { contains: search, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };
  const [rows, counts] = await Promise.all([
    prisma.service.findMany({
      where,
      orderBy: [{ sortOrder: "asc" }, { title: "asc" }],
      select: {
        id: true,
        slug: true,
        title: true,
        icon: true,
        status: true,
        scope: true,
        updatedAt: true,
      },
    }),
    prisma.service.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  return { rows, counts: countsOf(counts) };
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
