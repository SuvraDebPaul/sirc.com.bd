// src/lib/catalog/product-input.ts
// The rules every saved product follows, whether it comes from the form or from an Excel
// file, and telling what a save changed.
import { z } from "zod";
import { documentRows, LIMITS, specRows } from "./form";

const MAX_PRICE = 100_000_000;

const optText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep this under ${max} characters`)
    .transform((v) => v || null);

const optInt = (min: number, max: number, label: string) =>
  z
    .string()
    .trim()
    .transform((v, ctx) => {
      if (!v) return null;
      const n = Number(v.replace(/[,৳\s]/g, ""));
      if (!Number.isInteger(n) || n < min || n > max) {
        ctx.addIssue({
          code: "custom",
          message: `${label} must be a whole number from ${min} to ${max.toLocaleString("en")}`,
        });
        return z.NEVER;
      }
      return n;
    });

const lines = (maxLines: number, maxLen: number) =>
  z
    .string()
    .transform((v) =>
      v
        .split(/\r?\n/)
        // Pasted bullets go; "-40 °C probe" keeps its minus
        .map((l) => l.trim().replace(/^(?:[•●▪]\s*|[-*]\s+)/, ""))
        .filter(Boolean),
    )
    .pipe(
      z
        .array(
          z.string().max(maxLen, `Keep each line under ${maxLen} characters`),
        )
        .max(maxLines, `At most ${maxLines} lines`),
    );

const jsonRows = <T extends z.ZodTypeAny>(row: T, max: number, label: string) =>
  z
    .string()
    .transform((v, ctx) => {
      try {
        return JSON.parse(v || "[]") as unknown;
      } catch {
        ctx.addIssue({ code: "custom", message: `${label} could not be read` });
        return z.NEVER;
      }
    })
    .pipe(z.array(row).max(max, `At most ${max} ${label.toLowerCase()}`));

const schema = z
  .object({
    name: z.string().trim().min(2, "Enter the product name").max(200),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .max(120)
      .transform((v) => v || "")
      .refine((v) => !v || /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v), {
        message: "Use lowercase letters, numbers and dashes only",
      }),
    model: optText(100),
    sku: optText(64),
    summary: optText(LIMITS.summary),
    description: optText(20_000),
    categoryId: z.string().uuid("Choose a category"),
    brandId: z
      .string()
      .transform((v) => v || null)
      .pipe(z.string().uuid().nullable()),
    status: z.enum(["ACTIVE", "DRAFT", "ARCHIVED"]),
    priceMode: z.enum(["FIXED", "QUOTE"]),
    price: optInt(1, MAX_PRICE, "Price"),
    compareAtPrice: optInt(1, MAX_PRICE, "Was price"),
    stockStatus: z.enum(["IN_STOCK", "ON_ORDER", "OUT_OF_STOCK"]),
    warrantyMonths: optInt(0, LIMITS.warrantyMonths, "Warranty"),
    countryOfOrigin: optText(60),
    isFeatured: z.boolean(),
    features: lines(LIMITS.features, 300),
    includes: lines(LIMITS.includes, LIMITS.listItem),
    accessories: lines(LIMITS.accessories, LIMITS.listItem),
    specs: jsonRows(
      z.object({
        label: z
          .string()
          .trim()
          .min(1, "Give each specification a name")
          .max(LIMITS.specName, "A specification's name is too long"),
        value: z
          .string()
          .trim()
          .max(LIMITS.specValue, "A specification's value is too long"),
      }),
      LIMITS.specs,
      "Specifications",
    ),
    documents: jsonRows(
      z.object({
        title: z.string().trim().min(1, "Give each document a title").max(160),
        url: z
          .string()
          .trim()
          .max(1000)
          .refine(
            (u) => !u || /^https?:\/\/\S+$/.test(u),
            "Document links must start with https://",
          ),
      }),
      LIMITS.documents,
      "Documents",
    ),
  })
  .superRefine((v, ctx) => {
    if (v.priceMode === "FIXED" && !v.price) {
      ctx.addIssue({
        code: "custom",
        path: ["price"],
        message: "Enter the price, or choose “Price on request”",
      });
    }
    if (v.compareAtPrice && v.price && v.compareAtPrice <= v.price) {
      ctx.addIssue({
        code: "custom",
        path: ["compareAtPrice"],
        message: "The was price must be higher than the price",
      });
    }
  });

export type ProductInput = z.infer<typeof schema>;

export function readProductForm(formData: FormData) {
  const text = (k: string) => String(formData.get(k) ?? "");
  return schema.safeParse({
    name: text("name"),
    slug: text("slug"),
    model: text("model"),
    sku: text("sku"),
    summary: text("summary"),
    description: text("description"),
    categoryId: text("categoryId"),
    brandId: text("brandId"),
    status: text("status"),
    priceMode: text("priceMode"),
    price: text("price"),
    compareAtPrice: text("compareAtPrice"),
    stockStatus: text("stockStatus"),
    warrantyMonths: text("warrantyMonths"),
    countryOfOrigin: text("countryOfOrigin"),
    isFeatured: formData.get("isFeatured") === "on",
    features: text("features"),
    includes: text("includes"),
    accessories: text("accessories"),
    specs: text("specs"),
    documents: text("documents"),
  });
}

export const productData = (v: ProductInput, slug: string) => ({
  ...v,
  slug,
  // A "price on request" product keeps no price, so the storefront can't show a stale one
  price: v.priceMode === "FIXED" ? v.price : null,
  compareAtPrice: v.priceMode === "FIXED" ? v.compareAtPrice : null,
});

/** Field labels for the activity history ("Edited price, stock"). */
const fieldLabels: Partial<Record<keyof ProductInput, string>> = {
  name: "name",
  slug: "web address",
  model: "model",
  sku: "SKU",
  summary: "summary",
  description: "description",
  categoryId: "category",
  brandId: "brand",
  priceMode: "price type",
  price: "price",
  compareAtPrice: "was price",
  stockStatus: "availability",
  warrantyMonths: "warranty",
  countryOfOrigin: "country of origin",
  isFeatured: "recommended",
  features: "highlights",
  includes: "includes",
  accessories: "accessories",
  specs: "specifications",
  documents: "documents",
};

/** For telling what a save changed: stored JSON has its own key order. */
const comparable = (key: string, value: unknown) =>
  JSON.stringify(
    key === "specs"
      ? specRows(value).map((r) => [r.label, r.value])
      : key === "documents"
        ? documentRows(value).map((r) => [r.title, r.url])
        : (value ?? null),
  );

/** What differs between a stored product and what's about to be saved, by its label. */
export const changedFields = (before: object, after: object): string[] =>
  Object.entries(fieldLabels)
    .filter(
      ([k]) =>
        comparable(k, before[k as keyof typeof before]) !==
        comparable(k, after[k as keyof typeof after]),
    )
    .map(([, label]) => label);

/** The first message for each field. */
export function fieldErrorsOf(error: z.ZodError) {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    out[key] ??= issue.message;
  }
  return out;
}
