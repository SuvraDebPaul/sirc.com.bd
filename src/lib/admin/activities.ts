// src/lib/admin/activities.ts
// Back-office reads for field activities (/admin/activities).
import "server-only";
import { io } from "next/cache";
import { requireStaff } from "@/lib/auth/session";
import { activityGaps } from "@/lib/content/gaps";
import { type RichDoc, sanitizeDoc } from "@/lib/content/rich-text";
import { prisma } from "@/lib/prisma";
import type { ContentStatus } from "../../../generated/prisma/client";

/** A page an activity can lead to at its end. */
export type LinkTarget = {
  /** "/services/testing" */
  href: string;
  name: string;
  published: boolean;
  group: "Services" | "Solution areas";
};

export async function linkTargets(): Promise<LinkTarget[]> {
  const [services, solutions] = await Promise.all([
    prisma.service.findMany({
      orderBy: [{ sortOrder: "asc" }, { title: "asc" }],
      select: { slug: true, title: true, status: true },
    }),
    prisma.solution.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { slug: true, name: true, status: true },
    }),
  ]);
  return [
    ...services.map((s) => ({
      href: `/services/${s.slug}`,
      name: s.title,
      published: s.status === "PUBLISHED",
      group: "Services" as const,
    })),
    ...solutions.map((s) => ({
      href: `/solutions/${s.slug}`,
      name: s.name,
      published: s.status === "PUBLISHED",
      group: "Solution areas" as const,
    })),
  ];
}

/** Every activity in the order of the website, with what each still lacks. */
export async function listActivities() {
  const me = await requireStaff();
  await io();
  const [activities, texts, targets] = await Promise.all([
    prisma.fieldActivity.findMany({
      orderBy: [{ sortOrder: "asc" }, { title: "asc" }],
      omit: { body: true },
    }),
    // Asked of the database, so the texts themselves aren't sent for a list
    prisma.$queryRaw<{ id: string; text: boolean }[]>`
      SELECT id, body::text ~ '"type": "(text|image)"' AS text FROM field_activities`,
    linkTargets(),
  ]);
  const written = new Set(texts.filter((t) => t.text).map((t) => t.id));
  const pages = new Set(targets.map((t) => t.href));
  return {
    me,
    rows: activities.map((a) => ({
      id: a.id,
      slug: a.slug,
      title: a.title,
      kind: a.kind,
      summary: a.summary,
      status: a.status,
      coverImage: a.coverImage,
      gaps: activityGaps({
        summary: a.summary,
        text: written.has(a.id),
        kind: a.kind,
        cover: a.coverImage,
        // A page that was deleted since leads nowhere
        link: pages.has(a.relatedHref),
      }),
    })),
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

export type ActivityFormOptions = {
  targets: LinkTarget[];
  /** Kinds of work in use already. */
  kinds: string[];
};

/** Choices for the form: the pages to lead to, and the kinds of work. */
export async function activityFormOptions(): Promise<ActivityFormOptions> {
  const [targets, kinds] = await Promise.all([
    linkTargets(),
    prisma.fieldActivity.findMany({
      where: { kind: { not: "" } },
      distinct: ["kind"],
      orderBy: { kind: "asc" },
      select: { kind: true },
    }),
  ]);
  return { targets, kinds: kinds.map((k) => k.kind) };
}
