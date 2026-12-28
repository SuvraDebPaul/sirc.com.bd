// src/lib/catalog/form.ts
// The product form's values, shared by the page, the form and the save: a blank product, a
// saved one as form values, what's still missing, and reading a pasted specification list.
import type { PriceMode, ProductDocument, SpecRow, StockStatus } from "./types";

/** Lists are text with one item per line; an amount of 0 is an empty box. */
export type ProductFormValues = {
  id: string | null;
  /** The saved version these values come from. */
  updatedAt: string | null;
  name: string;
  slug: string;
  model: string;
  sku: string;
  summary: string;
  description: string;
  categoryId: string;
  brandId: string;
  status: "ACTIVE" | "DRAFT" | "ARCHIVED";
  priceMode: PriceMode;
  price: number;
  compareAtPrice: number;
  stockStatus: StockStatus;
  warrantyMonths: string;
  countryOfOrigin: string;
  isFeatured: boolean;
  features: string;
  includes: string;
  accessories: string;
  specs: SpecRow[];
  documents: ProductDocument[];
};

/** Datasheets are long: tables of over 200 rows, and footnotes in the name box. */
export const LIMITS = {
  summary: 400,
  specs: 300,
  specName: 2000,
  specValue: 4000,
  features: 20,
  includes: 100,
  accessories: 200,
  listItem: 1000,
  documents: 20,
  warrantyMonths: 120,
} as const;

export const blankProduct: ProductFormValues = {
  id: null,
  updatedAt: null,
  name: "",
  slug: "",
  model: "",
  sku: "",
  summary: "",
  description: "",
  categoryId: "",
  brandId: "",
  status: "DRAFT",
  priceMode: "QUOTE",
  price: 0,
  compareAtPrice: 0,
  stockStatus: "ON_ORDER",
  warrantyMonths: "",
  countryOfOrigin: "",
  isFeatured: false,
  features: "",
  includes: "",
  accessories: "",
  specs: [],
  documents: [],
};

/** JSON columns hold whatever was imported: keep only well-formed rows. */
export const rowsOf = <K extends string>(
  raw: unknown,
  keys: readonly [K, K],
): Record<K, string>[] =>
  Array.isArray(raw)
    ? raw.flatMap((r) =>
        r && typeof r === "object"
          ? [
              Object.fromEntries(
                keys.map((k) => [
                  k,
                  String((r as Record<string, unknown>)[k] ?? "").trim(),
                ]),
              ) as Record<K, string>,
            ]
          : [],
      )
    : [];

export const specRows = (raw: unknown): SpecRow[] =>
  rowsOf(raw, ["label", "value"]);
export const documentRows = (raw: unknown): ProductDocument[] =>
  rowsOf(raw, ["title", "url"]);

type SavedProduct = {
  [K in
    | "model"
    | "sku"
    | "summary"
    | "description"
    | "brandId"
    | "countryOfOrigin"]: string | null;
} & Pick<
  ProductFormValues,
  | "name"
  | "slug"
  | "categoryId"
  | "status"
  | "priceMode"
  | "stockStatus"
  | "isFeatured"
> & {
    id: string;
    updatedAt: Date;
    price: number | null;
    compareAtPrice: number | null;
    warrantyMonths: number | null;
    features: string[];
    includes: string[];
    accessories: string[];
    specs: unknown;
    documents: unknown;
  };

export const toFormValues = (p: SavedProduct): ProductFormValues => ({
  id: p.id,
  updatedAt: p.updatedAt.toISOString(),
  name: p.name,
  slug: p.slug,
  model: p.model ?? "",
  sku: p.sku ?? "",
  summary: p.summary ?? "",
  description: p.description ?? "",
  categoryId: p.categoryId,
  brandId: p.brandId ?? "",
  status: p.status,
  priceMode: p.priceMode,
  price: p.price ?? 0,
  compareAtPrice: p.compareAtPrice ?? 0,
  stockStatus: p.stockStatus,
  warrantyMonths: p.warrantyMonths === null ? "" : String(p.warrantyMonths),
  countryOfOrigin: p.countryOfOrigin ?? "",
  isFeatured: p.isFeatured,
  features: p.features.join("\n"),
  includes: p.includes.join("\n"),
  accessories: p.accessories.join("\n"),
  specs: specRows(p.specs),
  documents: documentRows(p.documents),
});

/** What the save action reads. Rows left empty are dropped. */
export function toFormData(v: ProductFormValues): FormData {
  const data = new FormData();
  const { id, updatedAt, specs, documents, isFeatured, ...rest } = v;
  if (id) data.set("id", id);
  if (updatedAt) data.set("updatedAt", updatedAt);
  for (const [key, value] of Object.entries(rest))
    data.set(key, value === 0 ? "" : String(value));
  if (isFeatured) data.set("isFeatured", "on");
  data.set(
    "specs",
    JSON.stringify(specs.filter((s) => s.label.trim() || s.value.trim())),
  );
  data.set(
    "documents",
    JSON.stringify(documents.filter((d) => d.title.trim() || d.url.trim())),
  );
  return data;
}

/** Things worth filling in, and the field to go to for each. */
export function missingFrom(
  v: ProductFormValues,
  photos: { count: number; own: number },
): { label: string; field: string }[] {
  const has = (label: string, field: string, ok: unknown) =>
    ok ? [] : [{ label, field }];
  return [
    ...has(
      photos.count ? "Your own photo" : "Photo",
      "photos",
      photos.count && photos.own,
    ),
    ...has("Brand", "brandId", v.brandId),
    ...has("Model number", "model", v.model.trim()),
    ...has("Country of origin", "countryOfOrigin", v.countryOfOrigin.trim()),
    ...has("Warranty period", "warrantyMonths", v.warrantyMonths.trim()),
    ...has("Summary", "summary", v.summary.trim()),
    ...has("Description", "description", v.description.trim()),
    ...has(
      "Specifications",
      "specs",
      v.specs.some((s) => s.label.trim()),
    ),
  ];
}

/**
 * Specification rows from pasted text, one per line: columns from Excel or a web page, or
 * "Name: value". More than two columns become a table row; a name alone becomes a heading.
 */
export function parseSpecs(text: string): SpecRow[] {
  return text.split(/\r?\n/).flatMap((raw) => {
    const line = raw.replace(/^\s*[•●▪*]\s*/, "");
    if (!line.trim()) return [];
    const cells = line.includes("\t")
      ? line.split("\t").map((c) => c.trim())
      : // Not every colon divides: "Ratio 1:10" is one piece
        (line.match(/^([^:]+):(?:\s+(.*)|)$/)?.slice(1) ?? [line]).map((c) =>
          (c ?? "").trim(),
        );
    // Empty cells at the end of a copied row
    while (cells.length > 1 && !cells.at(-1)) cells.pop();
    const [label, ...values] = cells;
    if (!label && !values.some(Boolean)) return [];
    return label
      ? [{ label, value: values.join(" | ") }]
      : [{ label: values.filter(Boolean).join(" | "), value: "" }];
  });
}
