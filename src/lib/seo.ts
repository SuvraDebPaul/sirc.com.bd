// src/lib/seo.ts
// Shared pieces of page metadata. Next.js merges metadata shallowly: a page that sets its
// own `openGraph` replaces the layout's entirely, so pages build theirs with openGraph()
// to keep the site name and locale on every link preview.
import type { Metadata } from "next";
import { isCloudinaryUrl, shareImageUrl } from "@/lib/images/cloudinary-url";

type OpenGraph = NonNullable<Metadata["openGraph"]>;

/** The brand as it appears in titles and link previews. */
export const SITE_TITLE = "SIRC Engineering";

export const openGraphBase = {
  siteName: SITE_TITLE,
  locale: "en_BD",
  type: "website",
} as const;

/**
 * A page's Open Graph data, with the site-wide fields filled in. Photos given as plain
 * URLs become 1200×630 JPEG previews (Cloudinary); give an object to pass one as is.
 */
export function openGraph(og: OpenGraph): OpenGraph {
  const images = og.images
    ? (Array.isArray(og.images) ? og.images : [og.images]).map((img) =>
        typeof img !== "string"
          ? img
          : isCloudinaryUrl(img)
            ? { url: shareImageUrl(img), width: 1200, height: 630 }
            : img,
      )
    : undefined;
  return {
    ...openGraphBase,
    ...og,
    ...(images ? { images } : {}),
  } as OpenGraph;
}

/**
 * Text for a meta description: one line, at most `max` characters, cut at a word.
 * Search engines show about 155 characters.
 */
export function metaDescription(text: string, max = 158): string {
  const flat = text.replace(/\s+/g, " ").trim();
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max - 1);
  const atWord = cut.slice(0, cut.lastIndexOf(" ")) || cut;
  return `${atWord.replace(/[\s,;:.–-]+$/, "")}…`;
}

/**
 * A page title for Google, which shows about 60 characters. Short titles get "| SIRC
 * Engineering" from the layout; long ones go without it, so the words that matter aren't cut.
 */
export const pageTitle = (title: string): NonNullable<Metadata["title"]> =>
  title.length > 46 ? { absolute: title } : title;
