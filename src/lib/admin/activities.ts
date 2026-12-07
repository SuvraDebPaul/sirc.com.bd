// src/lib/admin/activities.ts
// Back-office reads for field activities (/admin/activities).
import "server-only";
import { io } from "next/cache";
import { requireStaff } from "@/lib/auth/session";
import { type RichDoc, sanitizeDoc } from "@/lib/content/rich-text";
import { prisma } from "@/lib/prisma";
import type { ContentStatus } from "../../../generated/prisma/client";

export async function listActivities({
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
            { kind: { contains: search, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };
  const [rows, counts] = await Promise.all([
    prisma.fieldActivity.findMany({
      where,
      orderBy: [{ sortOrder: "asc" }, { title: "asc" }],
      select: {
        id: true,
        slug: true,
        title: true,
        kind: true,
        status: true,
        updatedAt: true,
      },
    }),
    prisma.fieldActivity.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  return {
    rows,
    counts: Object.fromEntries(
      counts.map((c) => [c.status, c._count._all]),
    ) as Partial<Record<ContentStatus, number>>,
  };
}

export type ActivityForEdit = {
  id: string;
  slug: string;
  title: string;
  kind: string;
  summary: string;
  body: RichDoc;
  relatedHref: string;
  coverImage: string | null;
  status: ContentStatus;
  updatedAt: Date;
};

export async function getActivityForEdit(
  id: string,
): Promise<ActivityForEdit | null> {
  await requireStaff();
  await io();
  const a = await prisma.fieldActivity.findUnique({ where: { id } });
  if (!a) return null;
  return {
    id: a.id,
    slug: a.slug,
    title: a.title,
    kind: a.kind,
    summary: a.summary,
    body: sanitizeDoc(a.body),
    relatedHref: a.relatedHref,
    coverImage: a.coverImage,
    status: a.status,
    updatedAt: a.updatedAt,
  };
}

type Choice = { slug: string; name: string; published: boolean };

export type ActivityFormOptions = {
  services: Choice[];
  solutions: Choice[];
  /** Labels already in use, offered as suggestions. */
  kinds: string[];
};

/** Choices for the form: link targets and existing labels. */
export async function activityFormOptions(): Promise<ActivityFormOptions> {
  const [services, solutions, kinds] = await Promise.all([
    prisma.service.findMany({
      orderBy: [{ sortOrder: "asc" }, { title: "asc" }],
      select: { slug: true, title: true, status: true },
    }),
    prisma.solution.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { slug: true, name: true, status: true },
    }),
    prisma.fieldActivity.findMany({
      where: { kind: { not: "" } },
      distinct: ["kind"],
      orderBy: { kind: "asc" },
      select: { kind: true },
    }),
  ]);
  return {
    services: services.map((s) => ({
      slug: s.slug,
      name: s.title,
      published: s.status === "PUBLISHED",
    })),
    solutions: solutions.map((s) => ({
      slug: s.slug,
      name: s.name,
      published: s.status === "PUBLISHED",
    })),
    kinds: kinds.map((k) => k.kind),
  };
}
