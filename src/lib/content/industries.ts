// src/lib/content/industries.ts
// Published industries for /industries, the Industries menu, /about and /contact. Written
// in the back office (/admin/industries); cached until one (or an article or service its
// menu cards point at) is saved.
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
  coverImage: true,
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
  coverImage: string | null;
};

/** Rows as the menu and the cards need them, with only links to pages that are published. */
async function toSummaries(rows: SummaryRow[]): Promise<IndustrySummary[]> {
  const [stories, services] = await Promise.all([
    guideCardsFor(rows.map((r) => r.storyPost)),
    prisma.service.findMany({
      where: { status: "PUBLISHED" },
      select: { slug: true },
    }),
  ]);
  const live = new Set(services.map((s) => `/services/${s.slug}`));
  return rows.map((r) => toSummary(r, stories, live));
}

const toSummary = (
  { highlightTitle, highlightText, highlightHref, storyPost, ...r }: SummaryRow,
  stories: Awaited<ReturnType<typeof guideCardsFor>>,
  services: Set<string>,
): IndustrySummary => ({
  ...r,
  highlight:
    highlightTitle &&
    highlightHref &&
    (!highlightHref.startsWith("/services/") || services.has(highlightHref))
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
  "use cache: remote";
  cacheLife("max");
  cacheTag("industries", "posts", "services");

  const rows = await prisma.industry.findMany({
    where: { status: "PUBLISHED" },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: summarySelect,
  });
  return toSummaries(rows);
}

export async function getPublishedIndustry(
  slug: string,
): Promise<IndustryDetail | null> {
  "use cache: remote";
  cacheLife("max");
  cacheTag("industries", `industry:${slug}`, "posts", "services");

  const i = await prisma.industry.findFirst({
    where: { slug, status: "PUBLISHED" },
    select: {
      ...summarySelect,
      intro: true,
      needs: true,
      updatedAt: true,
    },
  });
  if (!i) return null;
  const { intro, needs, updatedAt, ...row } = i;
  const [summary] = await toSummaries([row]);
  return {
    ...summary,
    intro: sanitizeDoc(intro),
    needs: sanitizePairs(needs),
    updatedAt: updatedAt.toISOString(),
  };
}
