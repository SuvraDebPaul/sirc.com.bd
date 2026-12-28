// src/lib/content/legal.ts
// The policy pages (/privacy, /terms, /returns). Edited by admins on /admin/legal; cached
// until one is saved.
import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { type RichDoc, sanitizeDoc } from "@/lib/content/rich-text";
import { prisma } from "@/lib/prisma";
import { dhakaToday } from "@/lib/quotations/dates";

export const LEGAL_SLUGS = ["privacy", "terms", "returns"] as const;
export type LegalSlug = (typeof LEGAL_SLUGS)[number];

export type LegalDoc = {
  slug: LegalSlug;
  title: string;
  summary: string;
  body: RichDoc;
  /** YYYY-MM-DD */
  updated: string;
};

export async function getLegalDoc(slug: LegalSlug): Promise<LegalDoc | null> {
  "use cache: remote";
  cacheLife("max");
  cacheTag("legal", `legal:${slug}`);

  const d = await prisma.legalPage.findUnique({ where: { slug } });
  if (!d) return null;
  return {
    slug,
    title: d.title,
    summary: d.summary,
    body: sanitizeDoc(d.body),
    updated: dhakaToday(d.updatedAt),
  };
}
