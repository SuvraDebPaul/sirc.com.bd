// src/lib/catalog/hero.ts
// The home-page hero slider: product-group slides (hero_slides) with the models they cover.
import { label } from "@/lib/catalog/labels";
import "server-only";
import type { Prisma } from "@db/client";
import { cacheLife, cacheTag } from "next/cache";
import { caps, shownProduct, shownText } from "@/lib/catalog/naming";
import { webUrl } from "@/lib/images/cloudinary-url";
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
  highlights: HeroHighlight[];
  /** "View all" link; empty = none. */
  href: string;
  /** Published products only, in the order set in the back office. */
  models: HeroModel[];
  /** Published products in the whole range: the category it links to, or its models. */
  total: number;
};

/** A highlight tile; `icon` is an id from SPEC_ICONS, or picked from the label when absent. */
export type HeroHighlight = SpecRow & { icon?: string };

/** Published products in the category a slide links to; null for any other link. */
export function linkedProductsWhere(
  href: string,
): Prisma.ProductWhereInput | null {
  const [, slug, sub] =
    /^\/category\/([\w-]+)(?:\/([\w-]+))?$/.exec(href) ?? [];
  if (!slug) return null;
  return {
    status: "ACTIVE",
    category: sub
      ? { slug: sub, parent: { slug } }
      : { OR: [{ slug }, { parent: { slug } }] },
  };
}

async function countLinkedProducts(href: string): Promise<number> {
  const where = linkedProductsWhere(href);
  return where ? prisma.product.count({ where }) : 0;
}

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

/** Stored highlights, keeping a chosen icon. */
export const asHighlights = (raw: unknown): HeroHighlight[] =>
  asSpecRows(raw).map((r) => {
    const icon = (r as { icon?: unknown }).icon;
    return {
      label: r.label,
      value: r.value,
      ...(typeof icon === "string" && icon ? { icon } : {}),
    };
  });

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
  if (model) return caps(model);
  const rest = p.brand
    ? p.name.replace(
        new RegExp(
          `^${p.brand.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s+`,
          "i",
        ),
        "",
      )
    : p.name;
  // The model code: the first word holding a digit ("IR4053" in "INSULATION TESTER
  // IR4053"), plus the code-like words after it ("1587 FC", "330 2 LL")
  const words = rest.split(/\s+/).map((w) => w.replace(/[,;:]+$/, ""));
  const start = words.findIndex(
    (w) =>
      /\d/.test(w) &&
      /^[A-Za-z0-9][A-Za-z0-9+\-/.]*$/.test(w) &&
      !MEASURE.test(w),
  );
  if (start < 0) return rest;
  const code = [words[start]];
  for (const [i, w] of words.slice(start + 1).entries()) {
    if (/^\d+$/.test(w)) {
      // "5 kV", "11 Function": a spec, not part of the code
      if (UNIT.test(words[start + i + 2] ?? "")) break;
      code.push(w);
    } else if (/^\d/.test(w)) {
      break; // "6.5", "18V/3A", "600W"
    } else if (/\d/.test(w) || /^[A-Z][A-Z0-9+]{0,2}$/.test(w)) {
      code.push(w); // "IP67", "FC", "PRO", "IAQ"
    } else {
      break;
    }
  }
  return caps(code.join(" "));
};

/** A measurement rather than a model code: "6.5", "600W", "12kV" (not "8845A"). */
const MEASURE = /^\d+\.\d+$|^\d+(\.\d+)?(kV|mV|mA|kA|kW|W|[kMG]?Hz|mm|cm|kg)$/;
/** Words after a number that make it a spec ("5 kV", "11 Function"). */
const UNIT =
  /^(k?V|mV|m?A|kA|k?W|[kMG]?Hz|mm|cm|m|M|kg|g|Function|Digit|Digits|Channel|Channels|Count|Phase)$/i;

export async function getHeroSlides(): Promise<HeroSlide[]> {
  "use cache: remote";
  cacheLife("max");
  cacheTag(label.catalog, label.hero);

  const rows = await prisma.heroSlide.findMany({
    where: { active: true },
    orderBy: { position: "asc" },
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

  const totals = await Promise.all(
    rows.map((r) => countLinkedProducts(r.linkHref)),
  );

  return rows.map((r, i) => ({
    id: r.id,
    title: shownText(
      r.title,
      r.products.map((p) => shownProduct(p.product)),
    ),
    text: r.text,
    tagline: r.tagline,
    priceMin: r.priceMin,
    priceMax: r.priceMax,
    image: r.image,
    highlights: asHighlights(r.highlights).slice(0, 6),
    href: r.linkHref,
    models: r.products.map(({ product: p }) => ({
      slug: p.slug,
      label: modelLabel(p),
      name: shownProduct(p),
      brand: p.brand && caps(p.brand.name),
      image: p.images[0] ? webUrl(p.images[0].url) : null,
    })),
    total: Math.max(totals[i], r.products.length),
  }));
}
