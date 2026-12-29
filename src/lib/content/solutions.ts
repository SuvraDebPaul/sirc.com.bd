// src/lib/content/solutions.ts
// Published solution areas for /solutions, the menus, the home page and the service and
// industry pages. Cached until a solution (or an article its Guide card points at) is
// changed in the back office, so these pages stay static.
import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { MenuFeature } from "@/config/menus/menu-features";
import {
  type SolutionSummary,
  splitServiceLine,
} from "@/config/menus/solutions-menu";
import { guideCardsFor } from "@/lib/content/posts";
import { type RichDoc, sanitizeDoc } from "@/lib/content/rich-text";
import { prisma } from "@/lib/prisma";

export type SolutionDetail = SolutionSummary & {
  intro: RichDoc;
  /** "What we do", each with its explanation ("" when none is written). */
  jobs: { name: string; text: string }[];
  outcomes: string[];
  coreService: string | null;
  updatedAt: string;
};

const summarySelect = {
  slug: true,
  name: true,
  icon: true,
  summary: true,
  coverImage: true,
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
  coverImage: string | null;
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
  services: r.services.map((line) => splitServiceLine(line).name),
  story: (storyPost && stories.get(storyPost)) || null,
});

/** Published solution areas in menu order. */
export async function getPublishedSolutions(): Promise<SolutionSummary[]> {
  "use cache: remote";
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
  "use cache: remote";
  cacheLife("max");
  cacheTag("solutions", `solution:${slug}`, "posts");

  const s = await prisma.solution.findFirst({
    where: { slug, status: "PUBLISHED" },
    select: {
      ...summarySelect,
      intro: true,
      outcomes: true,
      coreService: true,
      updatedAt: true,
    },
  });
  if (!s) return null;
  const { intro, outcomes, coreService, updatedAt, ...row } = s;
  return {
    ...toSummary(row, await guideCardsFor([row.storyPost])),
    intro: sanitizeDoc(intro),
    jobs: row.services.map(splitServiceLine),
    outcomes,
    coreService,
    updatedAt: updatedAt.toISOString(),
  };
}
