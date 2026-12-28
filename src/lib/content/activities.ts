// src/lib/content/activities.ts
// Published field activities for /activities and the Resources menu. Written in the back
// office (/admin/activities); cached until one is saved.
import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { type RichDoc, sanitizeDoc } from "@/lib/content/rich-text";
import { prisma } from "@/lib/prisma";

export type ActivitySummary = {
  slug: string;
  title: string;
  /** Short label, e.g. "Field testing". */
  kind: string;
  summary: string;
  coverImage: string | null;
};

export type ActivityDetail = ActivitySummary & {
  body: RichDoc;
  /** "/services/{slug}" or "/solutions/{slug}", or "". */
  relatedHref: string;
  updatedAt: string;
};

export const activityHref = (slug: string) => `/activities/${slug}`;

const summarySelect = {
  slug: true,
  title: true,
  kind: true,
  summary: true,
  coverImage: true,
} as const;

/** Published activities in display order. */
export async function getPublishedActivities(): Promise<ActivitySummary[]> {
  "use cache: remote";
  cacheLife("max");
  cacheTag("activities");

  return prisma.fieldActivity.findMany({
    where: { status: "PUBLISHED" },
    orderBy: [{ sortOrder: "asc" }, { title: "asc" }],
    select: summarySelect,
  });
}

export async function getPublishedActivity(
  slug: string,
): Promise<ActivityDetail | null> {
  "use cache: remote";
  cacheLife("max");
  cacheTag("activities", `activity:${slug}`);

  const a = await prisma.fieldActivity.findFirst({
    where: { slug, status: "PUBLISHED" },
    select: {
      ...summarySelect,
      body: true,
      relatedHref: true,
      updatedAt: true,
    },
  });
  if (!a) return null;
  return {
    ...a,
    body: sanitizeDoc(a.body),
    updatedAt: a.updatedAt.toISOString(),
  };
}
