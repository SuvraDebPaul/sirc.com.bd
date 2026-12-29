// src/lib/admin/catalogue/product-sheet.ts
// The products Excel file: its columns, a product as a row, and what an edited row changes.
// Export and import share it, so the layout is always the same.
import {
  productStatuses,
  productStatusName,
  stockStatuses,
  stockStatusName,
} from "@/lib/admin/shared/labels";
import {
  blankProduct,
  type ProductFormValues,
  parseSpecs,
} from "@/lib/catalog/form";
import { CELL_MAX, type Cell, type SheetLine } from "@/lib/excel/xlsx";

const COLUMNS = [
  { key: "name", title: "Product name", width: 46 },
  { key: "brand", title: "Brand", width: 16 },
  { key: "model", title: "Model number", width: 18 },
  { key: "category", title: "Category", width: 40 },
  { key: "sku", title: "SKU", width: 14 },
  { key: "country", title: "Country of origin", width: 18 },
  { key: "warranty", title: "Warranty (months)", width: 18, number: true },
  { key: "price", title: "Price (BDT)", width: 14, number: true },
  { key: "oldPrice", title: "Old price (BDT)", width: 15, number: true },
  { key: "availability", title: "Availability", width: 14 },
  { key: "status", title: "Status", width: 12 },
  { key: "recommended", title: "Recommended", width: 14 },
  { key: "summary", title: "Summary", width: 40 },
  { key: "description", title: "Description", width: 40 },
  { key: "features", title: "Highlights", width: 40 },
  { key: "includes", title: "Includes", width: 32 },
  { key: "accessories", title: "Optional accessories", width: 32 },
  { key: "specs", title: "Specifications", width: 40 },
  { key: "documents", title: "Documents", width: 32 },
  {
    key: "photos",
    title: "Photo links (not imported)",
    width: 28,
    fixed: true,
  },
  { key: "id", title: "ID (don't change)", width: 38, fixed: true },
] as const;

export type ColumnKey = (typeof COLUMNS)[number]["key"];
export type SheetColumnInfo = {
  key: ColumnKey;
  title: string;
  width: number;
  number?: boolean;
  fixed?: boolean;
};
export const SHEET_COLUMNS: readonly SheetColumnInfo[] = COLUMNS;
export const SHEET_NAME = "Products";
export const MAX_ROWS = 10_000;

/** On the import page and on the file's own second sheet. */
export const SHEET_RULES = [
  "Start from a fresh export each time. An old file puts its old values back.",
  "Change any cell to update that product. Add new products in the rows below the list; they need a name and a category.",
  "An empty cell changes nothing. To empty something, type a dash (-) in its cell.",
  "Photos are never added or changed. The photo links are only there to look at.",
  "Leave the ID column as it is. It finds the right product, even after you change its name. New products don't have one.",
  "Without an ID, a row with the same name, brand and model number as a product updates that product.",
];

export const SHEET_GUIDE = [
  ...SHEET_RULES,
  "Names are written as brand, model number, then what it is: Fluke 117 Digital Multimeter. For a new product, a brand or model number that's only in the name is filled in, and the name is put in this order.",
  "Price: an amount in whole taka, or On request.",
  "Warranty: in months. A new product without one gets your usual period from Settings.",
  "Category, Brand, Availability, Status and Recommended: choose from the list in the cell. Add new brands and categories on the website first.",
  "Highlights, Includes and Optional accessories: one item per line. In Excel, Alt+Enter starts a new line in a cell.",
  "Specifications: one per line, as Name: value. A name alone is a heading.",
  "Documents: one per line, as Title: link.",
  "When you're done, save the file and choose it under Products, Excel, Import. You see what will change before anything is saved.",
];

/** In place of a text Excel has no room for. Importing it changes nothing. */
const TOO_LONG = "(Too long for Excel. Change it on the product page.)";
const ON_REQUEST = "On request";
const yesNo = ["Yes", "No"];

/* --------------------------------------------------------- product → row */

/** A product as the form has it, with its brand and category by name. */
export type ListedProduct = {
  values: ProductFormValues;
  brand: string;
  category: string;
};

export const categoryPath = (name: string, parent?: string | null) =>
  parent ? `${parent} > ${name}` : name;

const oneLine = (s: string) => s.replace(/\s*\n\s*/g, " ").trim();
const specLine = (s: { label: string; value: string }) =>
  oneLine(s.value ? `${s.label}: ${s.value}` : s.label);
const documentLine = (d: { title: string; url: string }) =>
  oneLine(d.url ? `${d.title}: ${d.url}` : d.title);

export function toCells(
  { values: v, brand, category }: ListedProduct,
  photos: string[] = [],
): Record<ColumnKey, Cell> {
  const long = (text: string) => (text.length > CELL_MAX ? TOO_LONG : text);
  return {
    name: v.name,
    brand,
    model: v.model,
    category,
    sku: v.sku,
    country: v.countryOfOrigin,
    warranty: v.warrantyMonths === "" ? "" : Number(v.warrantyMonths),
    price: v.priceMode === "FIXED" ? v.price || "" : ON_REQUEST,
    oldPrice: (v.priceMode === "FIXED" && v.compareAtPrice) || "",
    availability: stockStatusName[v.stockStatus],
    status: productStatusName[v.status],
    recommended: v.isFeatured ? "Yes" : "No",
    summary: v.summary,
    description: long(v.description),
    features: long(v.features),
    includes: long(v.includes),
    accessories: long(v.accessories),
    specs: long(v.specs.map(specLine).join("\n")),
    documents: long(v.documents.map(documentLine).join("\n")),
    photos: long(photos.join("\n")),
    id: v.id ?? "",
  };
}

/** The choices for the drop-downs. */
export const choicesFor = (
  key: ColumnKey,
  brands: string[],
  categories: string[],
): { list: string[]; strict: boolean } | undefined => {
  const strict = (list: string[]) => ({ list, strict: true });
  switch (key) {
    case "category":
      return strict(categories);
    // Not strict, so a dash can take the brand off
    case "brand":
      return { list: brands, strict: false };
    case "availability":
      return strict(stockStatuses.map((s) => stockStatusName[s]));
    case "status":
      return strict(productStatuses.map((s) => productStatusName[s]));
    case "recommended":
      return strict(yesNo);
  }
};

/* --------------------------------------------------------- file → rows */

/** For comparing what people type: no difference in capitals or spaces. */
export const sameText = (s: string) =>
  s.trim().replace(/\s+/g, " ").toLowerCase();

export type SheetRow = {
  /** Its number in Excel. */
  row: number;
  /** Only the columns the file has. */
  cells: Partial<Record<ColumnKey, string>>;
};

/** Finds the columns by their headings, in any order. Throws an Error to show. */
export function toRows(lines: SheetLine[]): SheetRow[] {
  const plain = (title: string) => sameText(title.replace(/\(.*$/, ""));
  const byTitle = new Map(COLUMNS.map((c) => [plain(c.title), c.key]));
  const at = lines
    .slice(0, 10)
    .findIndex((l) => l.cells.some((c) => plain(c) === "product name"));
  if (at < 0)
    throw new Error(
      "This file has no “Product name” column. Export your products first, change that file, and import it here.",
    );
  const keys = lines[at].cells.map((title) => byTitle.get(plain(title)));
  const rows = lines.slice(at + 1).flatMap(({ row, cells }) => {
    const found: SheetRow["cells"] = {};
    keys.forEach((key, i) => {
      if (key && key !== "photos") found[key] ??= cells[i] ?? "";
    });
    return Object.values(found).some(Boolean) ? [{ row, cells: found }] : [];
  });
  if (!rows.length) throw new Error("There are no products in this file.");
  if (rows.length > MAX_ROWS)
    throw new Error(
      `This file has ${rows.length.toLocaleString("en-US")} rows. Import up to ${MAX_ROWS.toLocaleString("en-US")} at a time.`,
    );
  return rows;
}

/* -------------------------------------------------------- row → changes */

/** Brands and categories by name, as `sameText` writes them. */
export type SheetLists = {
  brands: Map<string, { id: string; name: string }>;
  /** By their whole path and, when only one has it, by their own name. */
  categories: Map<string, { id: string; name: string }>;
};

export function toLists(
  brands: { id: string; name: string }[],
  categories: { id: string; name: string; parent: string | null }[],
): SheetLists {
  const named = new Map<string, number>();
  for (const c of categories)
    named.set(sameText(c.name), (named.get(sameText(c.name)) ?? 0) + 1);
  return {
    brands: new Map(brands.map((b) => [sameText(b.name), b])),
    categories: new Map(
      categories.flatMap((c) => {
        const it = { id: c.id, name: categoryPath(c.name, c.parent) };
        const path: [string, typeof it] = [sameText(it.name), it];
        return named.get(sameText(c.name)) === 1
          ? [[sameText(c.name), it], path]
          : [path];
      }),
    ),
  };
}

type Patch = Partial<ProductFormValues> & { brand?: string; category?: string };
/** Something to tell about a cell. */
class Unclear extends Error {}

const amount = (text: string) => {
  const n = Number(text.replace(/[,৳\s]|\/-$|^(bdt|tk\.?)|(bdt|tk\.?)$/gi, ""));
  if (!Number.isFinite(n) || n < 0)
    throw new Unclear(`“${text}” isn't an amount`);
  // A formula like +5 % gives paisa; prices are in whole taka
  return Math.round(n);
};
const pick = <T extends string>(
  text: string,
  names: Record<T, string>,
  list: readonly T[],
): T => {
  const found = list.find(
    (k) =>
      sameText(names[k]).replace(/ /g, "") === sameText(text).replace(/ /g, ""),
  );
  if (!found)
    throw new Unclear(
      `“${text}” isn't one of ${list.map((k) => names[k]).join(", ")}`,
    );
  return found;
};
const linesOf = (text: string) =>
  text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

function readCell(
  key: ColumnKey,
  text: string,
  before: ProductFormValues,
  lists: SheetLists,
): Patch {
  // A dash empties a cell; what can't be empty says so below
  const cleared = /^[-–—]$/.test(text);
  const value = cleared ? "" : text;
  const needed = () => {
    if (cleared) throw new Unclear("can't be empty");
  };
  switch (key) {
    case "name":
      needed();
      return { name: oneLine(value) };
    case "brand": {
      if (cleared) return { brandId: "", brand: "" };
      const brand = lists.brands.get(sameText(text));
      if (!brand)
        throw new Unclear(
          `there's no brand “${text}”. Add it under Brands first`,
        );
      return { brandId: brand.id, brand: brand.name };
    }
    case "category": {
      needed();
      const category = lists.categories.get(
        sameText(text.replace(/\s*[>›]\s*/g, " > ")),
      );
      if (!category)
        throw new Unclear(
          `there's no category “${text}”. Choose one from the list, or add it under Categories first`,
        );
      return { categoryId: category.id, category: category.name };
    }
    case "model":
      return { model: oneLine(value) };
    case "sku":
      return { sku: oneLine(value) };
    case "country":
      return { countryOfOrigin: oneLine(value) };
    case "warranty": {
      if (cleared) return { warrantyMonths: "" };
      const [, n, years] =
        text.match(/^(\d+(?:\.\d+)?)\s*(?:months?|(years?|yrs?))?\.?$/i) ?? [];
      const months = Number(n) * (years ? 12 : 1);
      if (!Number.isInteger(months))
        throw new Unclear(`“${text}” isn't a number of months`);
      return { warrantyMonths: String(months) };
    }
    case "price":
      if (cleared || /request|quot/i.test(text))
        return { priceMode: "QUOTE", price: 0 };
      return { priceMode: "FIXED", price: amount(text) };
    case "oldPrice":
      return { compareAtPrice: cleared ? 0 : amount(text) };
    case "availability":
      needed();
      return { stockStatus: pick(text, stockStatusName, stockStatuses) };
    case "status":
      needed();
      return { status: pick(text, productStatusName, productStatuses) };
    case "recommended":
      if (!/^(yes|no|y|n|true|false)$/i.test(text) && !cleared)
        throw new Unclear(`“${text}” isn't Yes or No`);
      return { isFeatured: /^[yt]/i.test(value) };
    case "summary":
      return { summary: oneLine(value) };
    case "description":
    case "features":
    case "includes":
    case "accessories":
      return { [key]: value };
    case "specs": {
      // Lines left alone stay exactly the rows they were, however they're written
      const known = new Map(before.specs.map((s) => [specLine(s), s]));
      return {
        specs: linesOf(value).flatMap((l) => known.get(l) ?? parseSpecs(l)),
      };
    }
    case "documents": {
      const known = new Map(before.documents.map((d) => [documentLine(d), d]));
      return {
        documents: linesOf(value).map((l) => {
          const [, title, url] =
            l.match(/^(.*?)[:\s]*(https?:\/\/\S+)$/i) ?? [];
          return known.get(l) ?? { title: url ? title : l, url: url ?? "" };
        }),
      };
    }
    default:
      return {};
  }
}

export type SheetChange = {
  label: string;
  /** Left out for long texts. */
  from?: string;
  to?: string;
};

/**
 * What a row makes of a product (`stored`), or of a new one. Cells that are empty or the same
 * as what's stored now change nothing.
 */
export function readRow(
  row: SheetRow,
  stored: ListedProduct | null,
  lists: SheetLists,
): { product: ListedProduct; changes: SheetChange[]; problem?: string } {
  const before = stored ?? { values: blankProduct, brand: "", category: "" };
  const cells = toCells(before);
  let product = before;
  for (const { key, title, ...c } of SHEET_COLUMNS) {
    const text = row.cells[key]?.trim();
    if (!text || c.fixed || text === TOO_LONG) continue;
    if (stored && text === String(cells[key]).trim()) continue;
    try {
      const { brand, category, ...patch } = readCell(
        key,
        text,
        before.values,
        lists,
      );
      product = {
        values: { ...product.values, ...patch },
        brand: brand ?? product.brand,
        category: category ?? product.category,
      };
    } catch (e) {
      if (!(e instanceof Unclear)) throw e;
      return {
        product,
        changes: [],
        problem: `${title.replace(/ \(.*/, "")}: ${e.message}.`,
      };
    }
  }
  if (product.values.priceMode === "QUOTE" && product.values.compareAtPrice)
    product = {
      ...product,
      values: { ...product.values, compareAtPrice: 0 },
    };

  const after = toCells(product);
  const short = (v: Cell) => {
    const text =
      typeof v === "number" ? v.toLocaleString("en-IN") : v.replace(/\n/g, " ");
    return text.length > 80 ? null : text;
  };
  const changes = SHEET_COLUMNS.filter(
    ({ key }) => after[key] !== cells[key],
  ).map(({ key, title }): SheetChange => {
    const from = short(cells[key]);
    const to = short(after[key]);
    const label = title.replace(/ \(.*/, "");
    return from === null || to === null ? { label } : { label, from, to };
  });
  return { product, changes };
}

/* --------------------------------------------------------- the outcome */

export type RowResult = {
  row: number;
  name: string;
  kind: "new" | "update" | "same" | "problem";
  /** The product it's about, or for a new one its name, brand and model. */
  key: string;
  sku?: string;
  changes: SheetChange[];
  problem?: string;
};

/** Two rows for one product, or with one SKU: the first counts, the others are problems. */
export function markRepeats(results: RowResult[]): RowResult[] {
  const seen = new Map<string, number>();
  const skus = new Map<string, number>();
  return results.map((r) => {
    if (r.kind === "problem") return r;
    const first = seen.get(r.key);
    const sku = r.sku ? skus.get(r.sku) : undefined;
    if (first !== undefined)
      return {
        ...r,
        kind: "problem",
        problem: `Same product as row ${first}. To add it as a new one, empty its ID and change its name or model number.`,
      };
    if (sku !== undefined)
      return {
        ...r,
        kind: "problem",
        problem: `SKU: row ${sku} has the same one.`,
      };
    seen.set(r.key, r.row);
    if (r.sku) skus.set(r.sku, r.row);
    return r;
  });
}
