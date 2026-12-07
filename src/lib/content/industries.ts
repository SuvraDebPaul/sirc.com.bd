// src/lib/content/industries.ts
// Published industries for /industries, the Industries menu, /about and /contact. Written
// in the back office (/admin/industries); cached until one (or an article its Guide card
// points at) is saved.
import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import {
  featureKindFor,
  type IndustrySummary,
} from "@/config/menus/industries-menu";
import { type Pair, sanitizePairs } from "@/lib/content/pairs";
import { guideCardsFor } from "@/lib/content/posts";
import { type RichDoc, sanitizeDoc } from "@/lib/content/rich-text";
import { prisma } from "@/lib/prisma";

export type IndustryDetail = IndustrySummary & {
  intro: RichDoc;
  needs: Pair[];
  coverImage: string | null;
  updatedAt: string;
};

const summarySelect = {
  slug: true,
  name: true,
  icon: true,
  summary: true,
  products: true,
  solutions: true,
  services: true,
  highlightTitle: true,
  highlightText: true,
  highlightHref: true,
  storyPost: true,
} as const;

type SummaryRow = {
  slug: string;
  name: string;
  icon: string | null;
  summary: string;
  products: string[];
  solutions: string[];
  services: string[];
  highlightTitle: string;
  highlightText: string;
  highlightHref: string;
  storyPost: string | null;
};

const toSummary = (
  { highlightTitle, highlightText, highlightHref, storyPost, ...r }: SummaryRow,
  stories: Awaited<ReturnType<typeof guideCardsFor>>,
): IndustrySummary => ({
  ...r,
  highlight:
    highlightTitle && highlightHref
      ? {
          kind: featureKindFor(highlightHref),
          title: highlightTitle,
          description: highlightText,
          href: highlightHref,
        }
      : null,
  story: (storyPost && stories.get(storyPost)) || null,
});

/** Published industries in menu order. */
export async function getPublishedIndustries(): Promise<IndustrySummary[]> {
  "use cache";
  cacheLife("max");
  cacheTag("industries", "posts");

  const rows = await prisma.industry.findMany({
    where: { status: "PUBLISHED" },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: summarySelect,
  });
  const stories = await guideCardsFor(rows.map((r) => r.storyPost));
  return rows.map((r) => toSummary(r, stories));
}

export async function getPublishedIndustry(
  slug: string,
): Promise<IndustryDetail | null> {
  "use cache";
  cacheLife("max");
  cacheTag("industries", `industry:${slug}`, "posts");

  const i = await prisma.industry.findFirst({
    where: { slug, status: "PUBLISHED" },
    select: {
      ...summarySelect,
      intro: true,
      needs: true,
      coverImage: true,
      updatedAt: true,
    },
  });
  if (!i) return null;
  const { intro, needs, coverImage, updatedAt, ...row } = i;
  return {
    ...toSummary(row, await guideCardsFor([row.storyPost])),
    intro: sanitizeDoc(intro),
    needs: sanitizePairs(needs),
    coverImage,
    updatedAt: updatedAt.toISOString(),
  };
}
