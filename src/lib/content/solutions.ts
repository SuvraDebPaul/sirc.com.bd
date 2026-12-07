// src/lib/content/solutions.ts
// Published solution areas for /solutions, the menus, the home page and the service and
// industry pages. Cached until a solution (or an article its Guide card points at) is
// changed in the back office, so these pages stay static.
import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { MenuFeature } from "@/config/menu-features";
import type { SolutionSummary } from "@/config/menus/solutions-menu";
import { guideCardsFor } from "@/lib/content/posts";
import { type RichDoc, sanitizeDoc } from "@/lib/content/rich-text";
import { prisma } from "@/lib/prisma";

export type SolutionDetail = SolutionSummary & {
  intro: RichDoc;
  outcomes: string[];
  coreService: string | null;
  coverImage: string | null;
  updatedAt: string;
};

const summarySelect = {
  slug: true,
  name: true,
  icon: true,
  summary: true,
  services: true,
  productCategories: true,
  highlightCategory: true,
  highlightText: true,
  storyPost: true,
} as const;

type SummaryRow = {
  slug: string;
  name: string;
  icon: string | null;
  summary: string;
  services: string[];
  productCategories: string[];
  highlightCategory: string | null;
  highlightText: string;
  storyPost: string | null;
};

const toSummary = (
  { storyPost, ...r }: SummaryRow,
  stories: Map<string, MenuFeature>,
): SolutionSummary => ({
  ...r,
  story: (storyPost && stories.get(storyPost)) || null,
});

/** Published solution areas in menu order. */
export async function getPublishedSolutions(): Promise<SolutionSummary[]> {
  "use cache";
  cacheLife("max");
  cacheTag("solutions", "posts");

  const rows = await prisma.solution.findMany({
    where: { status: "PUBLISHED" },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: summarySelect,
  });
  const stories = await guideCardsFor(rows.map((r) => r.storyPost));
  return rows.map((r) => toSummary(r, stories));
}

export async function getPublishedSolution(
  slug: string,
): Promise<SolutionDetail | null> {
  "use cache";
  cacheLife("max");
  cacheTag("solutions", `solution:${slug}`, "posts");

  const s = await prisma.solution.findFirst({
    where: { slug, status: "PUBLISHED" },
    select: {
      ...summarySelect,
      intro: true,
      outcomes: true,
      coreService: true,
      coverImage: true,
      updatedAt: true,
    },
  });
  if (!s) return null;
  const { intro, outcomes, coreService, coverImage, updatedAt, ...row } = s;
  return {
    ...toSummary(row, await guideCardsFor([row.storyPost])),
    intro: sanitizeDoc(intro),
    outcomes,
    coreService,
    coverImage,
    updatedAt: updatedAt.toISOString(),
  };
}
