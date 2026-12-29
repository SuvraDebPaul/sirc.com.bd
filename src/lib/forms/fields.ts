// src/lib/forms/fields.ts
// Validation pieces shared by the forms (server side: this brings in the validation library).
import { z } from "zod";
import { normalisePhone } from "./phone";

/** The id of a record. */
export const idSchema = z.string().uuid();

export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep this under ${max} characters`)
    .transform((v) => v || undefined);

export const nameField = z
  .string()
  .trim()
  .min(2, "Please enter your name")
  .max(80, "Keep this under 80 characters");

export const phoneField = z
  .string()
  .trim()
  .transform((v, ctx) => {
    const phone = normalisePhone(v);
    if (!phone) {
      ctx.addIssue({
        code: "custom",
        message:
          "Enter a mobile number like 01712-345678, or an international number starting with +",
      });
      return z.NEVER;
    }
    return phone;
  });

export const emailField = z
  .string()
  .trim()
  .transform((v) => v || undefined)
  .pipe(z.email("Enter a valid email address").max(120).optional());

/** Product lines posted as JSON: [{ slug, quantity }]. Duplicates are merged. */
export const lineItemsField = (maxLines: number) =>
  z
    .string()
    .transform((raw, ctx) => {
      if (!raw) return [];
      try {
        return JSON.parse(raw) as unknown;
      } catch {
        ctx.addIssue({
          code: "custom",
          message: "Your list could not be read",
        });
        return z.NEVER;
      }
    })
    .pipe(
      z
        .array(
          z.object({
            slug: z.string().trim().min(1).max(200),
            quantity: z.coerce.number().int().min(1).max(9999),
          }),
        )
        .max(maxLines, `Up to ${maxLines} products per request`),
    )
    .transform((lines) => {
      const merged = new Map<string, number>();
      for (const l of lines)
        merged.set(l.slug, (merged.get(l.slug) ?? 0) + l.quantity);
      return [...merged].map(([slug, quantity]) => ({ slug, quantity }));
    });

/** First error per field, in the shape the forms read. */
export const fieldErrors = (error: z.ZodError) =>
  z.flattenError(error).fieldErrors as Record<string, string[] | undefined>;
