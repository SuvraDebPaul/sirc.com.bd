// src/lib/catalog/hero.ts
// The home-page hero slider: product-group slides (hero_slides) with the models they cover.
import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import type { SpecRow } from "./types";

export type HeroModel = {
  slug: string;
  /** The model number, or the product name (minus its brand) when it has none. */
  label: string;
  name: string;
  brand: string | null;
  /** The product's first photo. */
  image: string | null;
};

export type HeroSlide = {
  id: string;
  title: string;
  text: string;
  tagline: string;
  /** BDT. Both null = price on request; priceMax null = single / "from" price. */
  priceMin: number | null;
  priceMax: number | null;
  image: string;
  highlights: SpecRow[];
  /** "View all" link; empty = none. */
  href: string;
  /** Published products only, in the order set in the back office. */
  models: HeroModel[];
};

/** At most this many slides are shown. */
export const MAX_HERO_SLIDES = 9;

export const asSpecRows = (raw: unknown): SpecRow[] =>
  Array.isArray(raw)
    ? raw.filter(
        (r): r is SpecRow =>
          !!r &&
          typeof r.label === "string" &&
          typeof r.value === "string" &&
          r.value.trim() !== "",
      )
    : [];

/**
 * The chip label for a product: its model, or the model code at the start of its
 * name. "Fluke 1587 FC Insulation Multimeter" with no model -> "1587 FC".
 */
export const modelLabel = (p: {
  model: string | null;
  name: string;
  brand: { name: string } | null;
}) => {
  const model = p.model?.trim();
  if (model) return model;
  const rest = p.brand
    ? p.name.replace(
        new RegExp(
          `^${p.brand.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s+`,
          "i",
        ),
        "",
      )
    : p.name;
  // Leading words that look like a code: they hold a digit or are short capitals
  const words = rest.split(/\s+/);
  if (!/\d/.test(words[0] ?? "")) return rest;
  const code: string[] = [];
  for (const w of words) {
    if (code.length && /^\d+\.\d+$/.test(w)) break; // "8845A 6.5 Digit": a spec
    if (/\d/.test(w) || /^[A-Z0-9][A-Z0-9+\-/]{0,4}$/.test(w)) code.push(w);
    else break;
  }
  return code.join(" ");
};

export async function getHeroSlides(): Promise<HeroSlide[]> {
  "use cache";
  cacheLife("max");
  cacheTag("catalog", "hero");

  const rows = await prisma.heroSlide.findMany({
    where: { active: true },
    orderBy: { position: "asc" },
    take: MAX_HERO_SLIDES,
    select: {
      id: true,
      title: true,
      text: true,
      tagline: true,
      priceMin: true,
      priceMax: true,
      image: true,
      highlights: true,
      linkHref: true,
      products: {
        where: { product: { status: "ACTIVE" } },
        orderBy: { position: "asc" },
        select: {
          product: {
            select: {
              slug: true,
              name: true,
              model: true,
              brand: { select: { name: true } },
              images: {
                orderBy: { sortOrder: "asc" },
                take: 1,
                select: { url: true },
              },
            },
          },
        },
      },
    },
  });

  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    text: r.text,
    tagline: r.tagline,
    priceMin: r.priceMin,
    priceMax: r.priceMax,
    image: r.image,
    highlights: asSpecRows(r.highlights).slice(0, 6),
    href: r.linkHref,
    models: r.products.map(({ product: p }) => ({
      slug: p.slug,
      label: modelLabel(p),
      name: p.name,
      brand: p.brand?.name ?? null,
      image: p.images[0]?.url ?? null,
    })),
  }));
}
