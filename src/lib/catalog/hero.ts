// src/lib/catalog/hero.ts
import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import { keySpecs } from "./specs";
import type { SpecRow } from "./types";

export type HeroSlide = {
  slug: string;
  name: string;
  brand: string | null;
  summary: string | null;
  tagline: string;
  /** BDT. priceMax null = single price. */
  priceMin: number;
  priceMax: number | null;
  image: string;
  specs: SpecRow[];
  includes: string[];
  calibrationIncluded: boolean;
};

const asRows = (raw: unknown): SpecRow[] =>
  Array.isArray(raw)
    ? raw.filter(
        (r): r is SpecRow =>
          !!r &&
          typeof r.label === "string" &&
          typeof r.value === "string" &&
          r.value.trim() !== "",
      )
    : [];

/** Hand-picked tiles win; otherwise the best short specs, minus vague "Yes, …" values. */
export function heroSpecs(highlights: unknown, specs: unknown): SpecRow[] {
  const picked = asRows(highlights);
  if (picked.length) return picked.slice(0, 6);
  return keySpecs(
    asRows(specs).filter((r) => !/^(yes|no)\b/i.test(r.value)),
    6,
  );
}

export async function getHeroSlides(): Promise<HeroSlide[]> {
  "use cache";
  cacheLife("max");
  cacheTag("catalog", "hero");

  const rows = await prisma.featuredProduct.findMany({
    where: { active: true, product: { status: "ACTIVE" } },
    orderBy: { position: "asc" },
    take: 9,
    select: {
      priceMin: true,
      priceMax: true,
      tagline: true,
      heroImage: true,
      calibrationIncluded: true,
      highlights: true,
      product: {
        select: {
          slug: true,
          name: true,
          summary: true,
          specs: true,
          includes: true,
          brand: { select: { name: true } },
        },
      },
    },
  });

  return rows.map(({ product: p, ...f }) => ({
    slug: p.slug,
    name: p.name,
    brand: p.brand?.name ?? null,
    summary: p.summary,
    tagline: f.tagline,
    priceMin: f.priceMin,
    priceMax: f.priceMax,
    image: f.heroImage,
    specs: heroSpecs(f.highlights, p.specs),
    includes: p.includes,
    calibrationIncluded: f.calibrationIncluded,
  }));
}
