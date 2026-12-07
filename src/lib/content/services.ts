// src/lib/content/services.ts
// Published core services for /services/[slug], /solutions, /about and the solution and
// industry pages. Written in the back office (/admin/services); cached until one is saved.
import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { sanitizePairs } from "@/lib/content/pairs";
import { type RichDoc, sanitizeDoc } from "@/lib/content/rich-text";
import { prisma } from "@/lib/prisma";

export type ServiceSummary = {
  slug: string;
  title: string;
  /** Icon name from config/category-icons.ts. */
  icon: string | null;
  summary: string;
  /** Product category slugs ("Instruments we use"). */
  productCategories: string[];
  /** Solution area slugs. */
  solutions: string[];
};

export type ServiceDetail = ServiceSummary & {
  overview: RichDoc;
  scope: string[];
  deliverables: string[];
  process: { title: string; body: string }[];
  faqs: { question: string; answer: string }[];
  coverImage: string | null;
  updatedAt: string;
};

export const serviceHref = (slug: string) => `/services/${slug}`;

const summarySelect = {
  slug: true,
  title: true,
  icon: true,
  summary: true,
  productCategories: true,
  solutions: true,
} as const;

/** Published services in website order. */
export async function getPublishedServices(): Promise<ServiceSummary[]> {
  "use cache";
  cacheLife("max");
  cacheTag("services");

  return prisma.service.findMany({
    where: { status: "PUBLISHED" },
    orderBy: [{ sortOrder: "asc" }, { title: "asc" }],
    select: summarySelect,
  });
}

export async function getPublishedService(
  slug: string,
): Promise<ServiceDetail | null> {
  "use cache";
  cacheLife("max");
  cacheTag("services", `service:${slug}`);

  const s = await prisma.service.findFirst({
    where: { slug, status: "PUBLISHED" },
    select: {
      ...summarySelect,
      overview: true,
      scope: true,
      deliverables: true,
      process: true,
      faqs: true,
      coverImage: true,
      updatedAt: true,
    },
  });
  if (!s) return null;
  return {
    ...s,
    overview: sanitizeDoc(s.overview),
    process: sanitizePairs(s.process),
    faqs: sanitizePairs(s.faqs).map((f) => ({
      question: f.title,
      answer: f.body,
    })),
    updatedAt: s.updatedAt.toISOString(),
  };
}
