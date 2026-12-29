// src/lib/catalog/copy.ts
// Short, generated intro lines for listing pages until real copy is written
// (Category.description in the DB wins whenever it is filled in).
import { formatPrice } from "./format";
import { keySpecs } from "./specs";
import type { ProductCard, ProductDetail } from "./types";

/** "Fluke, Hioki and Extech" from the most common brands in a list. */
export function topBrandNames(products: ProductCard[], take = 3): string[] {
  const counts = new Map<string, number>();
  for (const p of products) {
    if (p.brand) counts.set(p.brand.name, (counts.get(p.brand.name) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, take)
    .map(([name]) => name);
}

export const joinNames = (names: string[]) =>
  names.length <= 1
    ? (names[0] ?? "")
    : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

export function listingIntro(name: string, products: ProductCard[]) {
  const brands = topBrandNames(products);
  const from = brands.length ? ` from ${joinNames(brands)}` : "";
  return `${name}${from}, supplied with genuine warranty, calibration support and delivery anywhere in Bangladesh.`;
}

export const distinctCount = (values: (string | undefined | null)[]) =>
  new Set(values.filter(Boolean)).size;

/* ------------------------------------------------------------ search engines */

/** Page titles for the main categories, in the words buyers search with. */
const CATEGORY_TITLES: Record<string, string> = {
  electrical: "Electrical test instruments in Bangladesh",
  "temperature-meters": "Thermal cameras & thermometers in Bangladesh",
  calibration: "Calibrators & calibration tools in Bangladesh",
  "hvac-clean-rooms": "HVAC & clean room instruments in Bangladesh",
  "insulation-resistance-battery": "Insulation & earth testers in Bangladesh",
  "power-energy": "Power quality & energy analysers in Bangladesh",
  "fault-testing-diagnostics": "Cable fault locators in Bangladesh",
  "mechanical-maintenance": "Vibration & battery testers in Bangladesh",
  networking: "Network cable testers in Bangladesh",
  "pharma-health-biomedical": "Biomedical test equipment in Bangladesh",
  "civil-equipment": "Civil & geophysical survey equipment in Bangladesh",
  "transformer-relay-testing": "Transformer & oil testers in Bangladesh",
  "renewable-energy": "Solar panels & solar equipment in Bangladesh",
  "education-research": "Test instruments for education & research",
};

export const categoryTitle = (c: { slug: string; name: string }) =>
  CATEGORY_TITLES[c.slug] ?? `${c.name} in Bangladesh`;

/**
 * A category's description, as typed in the back office: the first paragraph introduces
 * the page (and is the search-result text); the rest is the buying guide under the
 * products, where a paragraph starting with "## " is a heading.
 */
export function splitDescription(text: string | null | undefined) {
  const [intro = "", ...guide] = (text ?? "")
    .split(/\r?\n\s*\r?\n/)
    .map((p) => p.trim())
    .filter(Boolean);
  return { intro, guide };
}

/** Categories whose names say nothing about the product ("Other meters"). */
const VAGUE_CATEGORY = /^(other|general|misc)/i;

/** "V AC Range" as it reads inside a sentence: "V AC range". Abbreviations keep their capitals. */
const inSentence = (label: string) =>
  label.replace(/\b[A-Z][a-z]+/g, (word) => word.toLowerCase());

/**
 * An introduction built from the product's own data, shown until someone writes one, so
 * every product page has text of its own.
 */
export function productIntro(product: ProductDetail): string {
  const brand = product.brand?.name;
  const by =
    brand && !product.name.toLowerCase().includes(brand.toLowerCase())
      ? ` by ${brand}`
      : "";
  const range = VAGUE_CATEGORY.test(product.category.name)
    ? "test and measurement"
    : product.category.name.toLowerCase();
  const specs = keySpecs(product.specs, 3)
    .map((s) => `${inSentence(s.label.replace(/[:\s]+$/, ""))} ${s.value}`)
    .join("; ");
  const supply =
    product.priceMode === "FIXED" && product.price
      ? `Order it at ${formatPrice(product.price)}, with cash on delivery anywhere in Bangladesh.`
      : "SIRC Engineering supplies it on quotation, delivered anywhere in Bangladesh.";
  return [
    `The ${product.name}${by} is part of our ${range} range.`,
    specs ? `Key figures: ${specs}.` : "",
    supply,
    "Ask us for a calibration certificate if your work is audited.",
  ]
    .filter(Boolean)
    .join(" ");
}
