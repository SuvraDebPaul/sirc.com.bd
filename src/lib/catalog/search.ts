// src/lib/catalog/search.ts
// Site search without a database round trip per query.
//
// getSearchIndex() lists every active product once. Each search then scores that in-memory
// list on the server, so Neon is never touched by visitors typing queries. Two layers: the
// product rows sit in the host's shared cache, one entry for each main category so a save
// only reads its own category again, and each server keeps the prepared list in its own
// memory while it runs, because every read of the shared cache counts towards its limit.
import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { getDirectory } from "./data";
import { label } from "./labels";
import { searchRows, toCard } from "./rows";
import type { ProductCard, StockStatus } from "./types";

type Entry = {
  card: ProductCard;
  /** Lower-case words: name, model, SKU, brand, categories. */
  text: string;
  /** Same, letters and digits only ("Fluke Ti480 PRO" → "fluketi480pro"). */
  compact: string;
  /** Model / SKU compacted, for exact model-number hits. */
  models: string[];
  name: string;
  brand: string;
};

/** Letters and digits only, lower case. "TI-480" → "ti480". */
const compactOf = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");
const wordsOf = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9.+/]+/g, " ")
    .trim();

async function getSearchRows(top: string) {
  "use cache: remote";
  cacheLife("max");
  cacheTag(label.catalog, label.search(top));

  return searchRows(top);
}

export async function getSearchIndex(): Promise<Entry[]> {
  "use cache";
  cacheLife("max");

  const directory = await getDirectory();
  const rows = await Promise.all(directory.map((c) => getSearchRows(c.slug)));
  return rows.flat().map((p) => {
    const haystack = [p.name, p.model, p.sku, p.brand, p.category, p.top]
      .filter(Boolean)
      .join(" ");
    return {
      card: toCard(p),
      text: wordsOf(haystack),
      compact: compactOf(haystack),
      models: [p.model, p.sku]
        .filter(Boolean)
        .map((m) => compactOf(m as string)),
      name: wordsOf(p.name),
      brand: wordsOf(p.brand ?? ""),
    };
  });
}

const stockBonus: Record<StockStatus, number> = {
  IN_STOCK: 3,
  ON_ORDER: 1,
  OUT_OF_STOCK: 0,
};

/** Every query word must match somewhere. Higher score = better match. */
function score(e: Entry, words: string[], whole: string): number {
  let total = 0;
  for (const w of words) {
    const c = compactOf(w);
    if (!c) continue;
    if (e.text.includes(w)) {
      // Whole-word hits beat partial ones; name beats brand beats category
      const wordHit = new RegExp(`(^|\\s)${escapeRe(w)}(\\s|$)`).test(e.text);
      total += wordHit ? 10 : 6;
      if (e.name.includes(w)) total += 4;
      if (e.brand.includes(w)) total += 2;
    } else if (e.compact.includes(c)) {
      total += 5; // "ti 480" style splits, "87-v" vs "87V"
    } else {
      return 0; // a word that matches nothing rules the product out
    }
  }
  // The whole query as a model number: "ti480", "mit515/2", "87v"
  if (whole.length >= 2) {
    if (e.models.includes(whole)) total += 40;
    else if (e.models.some((m) => m.startsWith(whole))) total += 25;
    else if (e.compact.includes(whole)) total += 12;
  }
  if (e.name.startsWith(words[0] ?? "")) total += 3;
  total += stockBonus[e.card.stockStatus];
  if (e.card.priceMode === "FIXED") total += 1;
  return total;
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const MAX_RESULTS = 240;

/** What a visitor typed, from the address: one value, trimmed, not endless. */
export const cleanQuery = (raw: string | string[] | null | undefined) =>
  (Array.isArray(raw) ? raw[0] : (raw ?? "")).trim().slice(0, 100);

export type SearchResult = { products: ProductCard[]; total: number };

export function searchProducts(index: Entry[], query: string): SearchResult {
  const words = wordsOf(query).split(/\s+/).filter(Boolean).slice(0, 8);
  if (!words.length) return { products: [], total: 0 };
  const whole = compactOf(query);

  const hits: { card: ProductCard; s: number }[] = [];
  for (const e of index) {
    const s = score(e, words, whole);
    if (s > 0) hits.push({ card: e.card, s });
  }
  hits.sort((a, b) => b.s - a.s || a.card.name.localeCompare(b.card.name));
  return {
    products: hits.slice(0, MAX_RESULTS).map((h) => h.card),
    total: hits.length,
  };
}
