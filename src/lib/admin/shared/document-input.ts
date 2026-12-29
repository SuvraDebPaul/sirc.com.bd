// src/lib/admin/shared/document-input.ts
// What quotations and invoices share when they're saved: the line and money fields, the
// checks on the totals, the saved line rows and the signer. Used by quotation-actions and
// invoice-actions (server actions can't export helpers like these themselves).
import { TO_FIX } from "@/lib/forms/to-fix";
import "server-only";
import { z } from "zod";
import { emailField, optionalText, phoneField } from "@/lib/forms/fields";
import { prisma } from "@/lib/prisma";
import { MAX_QUOTE_LINES } from "@/lib/quotations/form";
import { quotationTotals } from "@/lib/quotations/totals";

export type DocSaveState = {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
};

/** Stops a save with a message at one field. */
export const fail = (field: string, message: string): DocSaveState => ({
  error: TO_FIX,
  fieldErrors: { [field]: message },
});

const money = (max: number) => z.coerce.number().int().min(0).max(max);
/** 0–50 with up to two decimals (7.5, 2.25). */
const percent = z.coerce
  .number()
  .min(0, "Can't be negative")
  .max(50, "Up to 50%")
  .transform((n) => Math.round(n * 100) / 100);

/** Optional text on a line; empty stays "". */
const longText = (max: number, what: string) =>
  z
    .string()
    .trim()
    .max(
      max,
      `Keep the ${what} under ${max.toLocaleString("en-US")} characters`,
    )
    .optional()
    .default("");

/** A YYYY-MM-DD date from a date picker. */
export const dayField = (message: string) =>
  z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, message)
    .refine((d) => !Number.isNaN(Date.parse(d)), message);

export const lineSchema = z.object({
  productId: z.string().uuid().nullable(),
  name: z
    .string()
    .trim()
    .min(1, "Give every line a description")
    .max(200, "Keep line names under 200 characters"),
  imageUrl: z
    .string()
    .trim()
    .max(500)
    .refine((u) => !u || /^https:\/\//.test(u), "Images must be https links")
    .optional()
    .default(""),
  highlights: longText(2000, "highlights"),
  inTheBox: longText(1500, "in-the-box list"),
  model: longText(100, "model"),
  brand: longText(100, "brand"),
  origin: longText(60, "country of origin"),
  details: longText(1000, "other details"),
  unit: longText(12, "unit"),
  taxable: z.boolean().optional().default(true),
  quantity: z.coerce
    .number()
    .int("Quantities are whole numbers")
    .min(1, "Quantity must be at least 1")
    .max(99_999),
  unitPrice: money(100_000_000),
  /** Also saved to the product: the model and country, the price. */
  keepDetails: z.boolean().optional().default(false),
  keepPrice: z.boolean().optional().default(false),
});

/** Fields every priced document has: who it's for, the lines, the money, notes and terms. */
export const docBaseSchema = z.object({
  /** The customer picked in the editor; null links (or adds) one by mobile number. */
  customerId: z.string().uuid().nullable(),
  name: z
    .string()
    .trim()
    .min(2, "Enter the customer's name")
    .max(80, "Keep it under 80 characters"),
  company: optionalText(120),
  phone: phoneField,
  email: emailField,
  address: optionalText(300),
  attention: optionalText(120),
  subject: optionalText(200),
  lines: z
    .array(lineSchema)
    .min(1, "Add at least one line")
    .max(MAX_QUOTE_LINES, `Up to ${MAX_QUOTE_LINES} lines`),
  discount: money(100_000_000),
  discountPercent: z.coerce
    .number()
    .min(0)
    .max(100, "Up to 100%")
    .transform((n) => Math.round(n * 100) / 100)
    .nullable(),
  deliveryFee: money(1_000_000),
  adjustment: z.coerce.number().int().min(-10_000_000).max(10_000_000),
  adjustmentLabel: optionalText(40),
  vatPercent: percent,
  aitPercent: percent,
  signedById: z.string().uuid().nullable(),
  notes: optionalText(1500),
  terms: optionalText(5000),
});

export type DocBase = z.infer<typeof docBaseSchema>;

/** Reads the editor's JSON payload; on failure, the first message per field. */
export function parsePayload<S extends z.ZodTypeAny>(
  formData: FormData,
  schema: S,
): { data: z.infer<S> } | DocSaveState {
  let raw: unknown;
  try {
    raw = JSON.parse(String(formData.get("payload") ?? ""));
  } catch {
    return { error: "The form couldn't be read. Reload and try again." };
  }
  const parsed = schema.safeParse(raw);
  if (parsed.success) return { data: parsed.data };
  const fieldErrors: Record<string, string> = {};
  for (const issue of parsed.error.issues) {
    const key =
      issue.path[0] === "lines" ? "lines" : String(issue.path[0] ?? "form");
    fieldErrors[key] ??= issue.message;
  }
  return { error: TO_FIX, fieldErrors };
}

/** The totals, or the field error that stops the save. */
export function docTotals(v: DocBase) {
  const totals = quotationTotals(v.lines, {
    discount: v.discount,
    discountPercent: v.discountPercent,
    deliveryFee: v.deliveryFee,
    vatPercent: v.vatPercent,
    aitPercent: v.aitPercent,
    adjustment: v.adjustment,
  });
  const problem: DocSaveState | null =
    !v.discountPercent && v.discount > totals.subtotal
      ? {
          error: TO_FIX,
          fieldErrors: { discount: "The discount is more than the subtotal" },
        }
      : totals.total < 0
        ? {
            error: TO_FIX,
            fieldErrors: { adjustment: "This makes the total less than zero" },
          }
        : null;
  return { totals, problem };
}

/** Line rows to save; product links only for products that still exist. */
export async function docItems(lines: DocBase["lines"]) {
  const productIds = [
    ...new Set(lines.map((l) => l.productId).filter(Boolean)),
  ] as string[];
  const existing = new Set(
    (
      await prisma.product.findMany({
        where: { id: { in: productIds } },
        select: { id: true },
      })
    ).map((p) => p.id),
  );
  return lines.map((l, position) => ({
    position,
    productId: l.productId && existing.has(l.productId) ? l.productId : null,
    name: l.name,
    imageUrl: l.imageUrl || null,
    highlights: l.highlights || null,
    inTheBox: l.inTheBox || null,
    model: l.model || null,
    brand: l.brand || null,
    origin: l.origin || null,
    details: l.details || null,
    unit: l.unit || null,
    quantity: l.quantity,
    unitPrice: l.unitPrice,
    lineTotal: l.quantity * l.unitPrice,
    taxable: l.taxable,
  }));
}

/** The signer, if they're still an active staff member. */
export async function activeSigner(id: string | null) {
  if (!id) return null;
  const s = await prisma.staff.findFirst({
    where: { id, isActive: true },
    select: { id: true },
  });
  return s?.id ?? null;
}

/** The money columns both tables share. */
export const docMoney = (
  v: DocBase,
  totals: ReturnType<typeof quotationTotals>,
) => ({
  subtotal: totals.subtotal,
  discount: totals.discount,
  discountPercent: v.discountPercent || null,
  deliveryFee: totals.deliveryFee,
  adjustment: totals.adjustment,
  adjustmentLabel: v.adjustmentLabel ?? null,
  vatPercent: v.vatPercent,
  vatAmount: totals.vatAmount,
  aitPercent: v.aitPercent,
  aitAmount: totals.aitAmount,
  total: totals.total,
});
