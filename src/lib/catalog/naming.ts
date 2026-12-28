// src/lib/catalog/naming.ts
// Product names are written brand, model number, then what it is: "Fluke 117 Digital
// Multimeter". Finds the parts of a name, and puts a name in that order.

/** What a name says. Empty where it isn't clear. */
export type NameParts = { brand: string; model: string; main: string };

/** For comparing: "Pro'sKit" and "Proskit", "UNI-T" and "Uni T", "750-1" and "750 1". */
const bare = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
/** A word of a name without the signs around it: "ET10:", "VS290™", "(117)". */
const plain = (w: string) =>
  w.replace(/[®™©]/g, "").replace(/^[("“]+|[)"”:;,|]+$/g, "");
const wordsOf = (s: string) => s.trim().split(/\s+/).filter(Boolean);
/** What's left of a name: without the model again, or a dash or comma at its edges. */
const rest = (words: string[], model = "") =>
  words
    .filter((w) => model.length < 4 || bare(w) !== bare(model))
    .join(" ")
    .replace(/^[\s–—|:,-]+|[\s–—|:,-]+$/g, "");

/** Has a digit, and nothing a model number wouldn't have. */
const isCode = (w: string) => /\d/.test(w) && /^[A-Za-z0-9][\w./+-]*$/.test(w);
/** A size or a quantity: "600A", "9PCS", "3-in-1", "4-Wire". */
const isMeasure = (w: string) =>
  /^\d+([.,/]\d+)?-?(mm|cm|m|km|ft|in|inch|v|kv|mv|a|ma|ka|w|kw|va|kva|kg|g|oz|k|hz|khz|mhz|ghz|mp|db|pcs|pc|ch|p|d|x|(channel|phase|wire|way|pole|digit|function|point|pin)s?)$/i.test(
    w,
  ) ||
  /^\d+-in-\d+$/i.test(w) ||
  /^\d\/\d$/.test(w);
/** "87V" and "742A" right after a brand or letters are models, "600A" elsewhere isn't. */
const isLettered = (w: string) => /^(\d{2,}-?[A-Z]|\d{3,}[a-z])$/.test(w);
/** Clearly a model wherever it stands: letters with two digits or more, or a long number. */
const isStrong = (w: string) =>
  isCode(w) &&
  !isMeasure(w) &&
  (/^(?=(.*\d){2})[A-Z][\w./+-]*$/.test(w) || /^\d{4,}(-\d+)?[A-Z]*$/.test(w));

/** Capitals before a number that aren't part of a model: "AC 1000 V". */
const NOT_MODEL =
  /^(AC|DC|LED|LCD|USB|RMS|TRMS|LAN|RTD|PH|EC|TDS|IR|UV|GPS|HD|UHD|HVAC|CAT|TYPE|SET|KIT|FOR|AND|WITH|TO|IN|OF)$/i;
/** After a number they make it a pressure: "2000 hPa". */
const PRESSURE = /^([hkM]?Pa|m?bar|psi)$/i;
/** Belongs to the model before it: "62 MAX", "28 II", "AR823 Plus". */
const SUFFIX = /^(MAX\+?|PRO\+?|PLUS|FC|II|III|IV|EX|SD)$/i;

/** The model number starting at `at`, and how many words it takes. */
function modelAt(words: string[], at: number, branded: boolean) {
  const w = (i: number) => plain(words[i] ?? "");
  const code = (i: number, sure: boolean) =>
    isCode(w(i)) && (!isMeasure(w(i)) || (sure && isLettered(w(i))));
  let n = 0;
  if (
    code(at, branded || /^\d{4,}/.test(w(at))) &&
    !(/^\d+$/.test(w(at)) && PRESSURE.test(w(at + 1)))
  )
    n = 1;
  // "DT 2235B", "KEW 1052"
  else if (
    /^[A-Z]{1,4}$/.test(w(at)) &&
    !NOT_MODEL.test(w(at)) &&
    /^\d/.test(w(at + 1)) &&
    code(at + 1, true)
  )
    n = 2;
  if (!n) return null;
  while (SUFFIX.test(w(at + n))) n++;
  const models = [Array.from({ length: n }, (_, i) => w(at + i)).join(" ")];
  // Several: "5681, 5683, and 5684"
  while (/,$/.test(words[at + n - 1]) || /^(and|&)$/i.test(w(at + n))) {
    const next = /^(and|&)$/i.test(w(at + n)) ? n + 1 : n;
    if (!code(at + next, true)) break;
    models.push(w(at + next));
    n = next + 1;
  }
  return { model: models.join(", "), n };
}

/** The model numbers a name ends with: "… CURRENT PROBE CT6833, CT6833-01". */
function modelAtEnd(words: string[], from: number) {
  let at = words.length;
  while (at - 1 > from && isStrong(plain(words[at - 1]))) {
    at--;
    if (/^(and|&)$/i.test(words[at - 1]) && isStrong(plain(words[at - 2])))
      at--;
    else if (!/,$/.test(words[at - 1])) break;
  }
  const models = words.slice(at).map(plain).filter(isStrong);
  return models.length ? { model: models.join(", "), at } : null;
}

/** The words without the brand they start with, also when it's stuck to the next word. */
function afterBrand(words: string[], brand: string): string[] | null {
  const wanted = bare(brand);
  if (!wanted) return null;
  let text = "";
  for (let n = 1; n <= 3 && n <= words.length; n++) {
    text += bare(words[n - 1]);
    if (text === wanted) return words.slice(n);
  }
  // "Kyoritsu-5202", "Fluke568"
  const first = words[0] ?? "";
  for (let n = 1; n < first.length; n++)
    if (bare(first.slice(0, n)) === wanted && /\d/.test(first.slice(n)))
      return [first.slice(n).replace(/^-/, ""), ...words.slice(1)];
  return null;
}

/**
 * The parts of a name. The brand is one of `brands`; the model is the number after it, or
 * an unmistakable one at the end of the name.
 */
export function readName(name: string, brands: string[]): NameParts {
  let words = wordsOf(name);
  let brand = "";
  for (const b of brands) {
    const after = b.length > brand.length && afterBrand(wordsOf(name), b);
    if (after) {
      brand = b;
      words = after;
    }
  }
  const first = modelAt(words, 0, Boolean(brand));
  if (first)
    return {
      brand,
      model: first.model,
      main: rest(words.slice(first.n), first.model),
    };
  const end = modelAtEnd(words, 0);
  return end
    ? { brand, model: end.model, main: rest(words.slice(0, end.at)) }
    : { brand, model: "", main: rest(words) };
}

/** What a name says after taking out this brand and model, wherever the model stands. */
export function mainName(name: string, brand: string, model: string): string {
  const words = afterBrand(wordsOf(name), brand) ?? wordsOf(name);
  if (!model.trim()) return rest(words);
  const read = readName(words.join(" "), []);
  if (bare(read.model) === bare(model)) return read.main;
  // Also "T6 1000" for the model T6-1000. A short one, "3", could be anything further on
  const last = model.trim().length > 2 ? words.length : 1;
  for (let i = 0; i < last; i++)
    for (let n = 1; n <= 6 && i + n <= words.length; n++)
      if (bare(words.slice(i, i + n).join("")) === bare(model))
        return rest([...words.slice(0, i), ...words.slice(i + n)], model);
  return rest(words);
}

export const fullName = (brand: string, model: string, main: string) =>
  [brand, model, main]
    .map((s) => s.trim())
    .filter(Boolean)
    .join(" ");

/** A name in the right order: brand, model number, then the rest. */
export const orderName = (name: string, brand: string, model: string) =>
  fullName(brand, model, mainName(name, brand, model));

/** Fills in a brand or model that's only in the name, and puts the name in order. */
export function tidyName(
  p: { name: string; brand: string; model: string },
  brands: string[],
) {
  const read = readName(
    p.brand ? fullName(p.brand, "", mainName(p.name, p.brand, "")) : p.name,
    p.brand ? [p.brand] : brands,
  );
  const brand = p.brand || read.brand;
  const model = p.model || read.model;
  return { brand, model, name: orderName(p.name, brand, model) };
}

/* ----------------------------------------------------------- how it's shown */

/** A brand or model number as shown: in capitals. Signs like µ and Ω stay as they are. */
export const caps = (s: string) =>
  s.replace(/[a-zà-öø-þ]+/g, (letters) => letters.toUpperCase());

/** Where these words stand among the others: "UT 61E" is found in "UNI-T UT61E Meter". */
function findWords(words: string[], wanted: string, from = 0) {
  const key = bare(wanted);
  if (key)
    for (let at = from; at < words.length; at++)
      for (let n = 1, text = ""; at + n <= words.length; n++) {
        text += bare(words[at + n - 1]);
        if (text === key) return { at, n };
        if (!key.startsWith(text)) break;
      }
  return null;
}

/**
 * A product's name as it's shown everywhere: brand and model number in capitals, the rest
 * the way it was typed. What's saved doesn't change.
 */
export function shownName(
  name: string,
  brand?: string | null,
  model?: string | null,
) {
  // The spaces are kept: words are at the even places
  const parts = name.split(/(\s+)/);
  const words = parts.filter((_, i) => i % 2 === 0);
  const raise = (hit: { at: number; n: number } | null) => {
    if (hit)
      for (let i = hit.at; i < hit.at + hit.n; i++) words[i] = caps(words[i]);
    return hit;
  };
  if (brand && !raise(findWords(words, brand))) {
    // Stuck to the model: "Fluke568"
    const first = words[0] ?? "";
    if (
      /^\d/.test(first.slice(brand.length)) &&
      first.toLowerCase().startsWith(brand.toLowerCase())
    )
      words[0] = caps(first);
  }
  // Older papers were saved without the model: then the name tells it
  const code = model || (brand ? readName(name, [brand]).model : "");
  if (code) {
    const hit = raise(findWords(words, code));
    // Several: "5681, 5683 and 5684"
    if (!hit)
      for (const one of code.split(/,\s*/)) raise(findWords(words, one));
    // A maker that isn't one of our brands still stands before its model: "Goot KS-60"
    else if (!brand && hit.at === 1) words[0] = caps(words[0]);
  }
  return parts.map((p, i) => (i % 2 ? p : words[i / 2])).join("");
}

/** Text that mentions products, with their names in it as shown. */
export const shownText = (text: string, shown: string[]) =>
  shown.reduce((t, name) => {
    const at = name ? t.toLowerCase().indexOf(name.toLowerCase()) : -1;
    return at < 0 ? t : t.slice(0, at) + name + t.slice(at + name.length);
  }, text);

/** Prisma select for `shownProduct`. */
export const shownSelect = {
  name: true,
  model: true,
  brand: { select: { name: true } },
} as const;

type Named = {
  name: string;
  model: string | null;
  brand: { name: string } | null;
};
/** A catalogue product's name as shown. */
export const shownProduct = (p: Named) =>
  shownName(p.name, p.brand?.name, p.model);

/** Prisma select for `shownItem`, on lines that keep only the product's name. */
export const shownItemSelect = {
  product: { select: { model: true, brand: { select: { name: true } } } },
} as const;
/** The name on an order or lead line, as shown. */
export const shownItem = (i: {
  productName: string;
  product?: Omit<Named, "name"> | null;
}) => shownName(i.productName, i.product?.brand?.name, i.product?.model);

/** Equipment on a repair job or warranty certificate, as shown. */
export function shownGear<
  T extends { productName: string; brand: string | null; model: string | null },
>(e: T) {
  return {
    ...e,
    productName: shownName(e.productName, e.brand, e.model),
    brand: e.brand && caps(e.brand),
    model: e.model && caps(e.model),
  };
}

/** A saved line of a document, as shown: its name, brand and model number. */
export function shownLine<
  T extends {
    name: string;
    brand: string | null;
    model: string | null;
    inTheBox?: string | null;
  },
>(line: T) {
  const name = shownName(line.name, line.brand, line.model);
  return {
    ...line,
    name,
    // The instrument itself is often the first thing in its box
    inTheBox: line.inTheBox ? shownText(line.inTheBox, [name]) : null,
    brand: line.brand && caps(line.brand),
    model: line.model && caps(line.model),
  };
}
