// src/lib/admin/content-schema.ts
// Form-field rules shared by the back-office content editors (solutions, services,
// industries). Plain helpers: the "use server" action files can't export them.
import { z } from "zod";
import { isCategoryIconName } from "@/config/category-icons";

export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** One entry per line: trimmed, blank lines and repeats dropped. */
export const lines = (max: number, maxLength: number, label: string) =>
  z
    .string()
    .max(20_000)
    .default("")
    .transform((v) => [
      ...new Set(
        v
          .split(/\r?\n/)
          .map((l) => l.trim().replace(/\s+/g, " "))
          .filter(Boolean),
      ),
    ])
    .refine((l) => l.length <= max, `Keep it to ${max} lines`)
    .refine(
      (l) => l.every((x) => x.length <= maxLength),
      `Keep each ${label} under ${maxLength} characters`,
    );

export const iconField = z
  .string()
  .default("")
  .refine((v) => !v || isCategoryIconName(v), "Pick an icon from the list");

export const coverImageField = z
  .string()
  .trim()
  .max(500)
  .default("")
  .refine(
    (v) => !v || /^https:\/\/\S+$/.test(v),
    "Use a secure link starting with https://",
  );

export const intentField = z
  .enum(["save", "publish", "unpublish"])
  .default("save");

/** First message per field, for the form. */
export function fieldErrorsOf(error: z.ZodError) {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues)
    fieldErrors[String(issue.path[0] ?? "form")] ??= issue.message;
  return fieldErrors;
}

/** Single-value form fields as strings; repeated (checkbox) fields are read separately. */
export const singleFields = (formData: FormData, repeated: string[]) =>
  Object.fromEntries(
    [...formData.entries()]
      .filter(([k]) => !repeated.includes(k))
      .map(([k, v]) => [k, String(v)]),
  );

/**
 * Ticked values that exist in `allowed`, keeping the order they were saved in before
 * (curated order shows on the website) and adding new ones at the end.
 */
export function tickedInOrder(
  formData: FormData,
  name: string,
  allowed: Set<string>,
  before: string[] = [],
) {
  const ticked = new Set(
    formData
      .getAll(name)
      .map(String)
      .filter((v) => allowed.has(v)),
  );
  const kept = before.filter((v) => ticked.has(v));
  return [...kept, ...[...ticked].filter((v) => !kept.includes(v))];
}

export function savedKindOf(intent: string, status: string) {
  return intent === "publish"
    ? ("published" as const)
    : intent === "unpublish"
      ? ("unpublished" as const)
      : status === "PUBLISHED"
        ? ("updated" as const)
        : ("draft" as const);
}

export function nextStatus(intent: string, before?: "DRAFT" | "PUBLISHED") {
  return intent === "publish"
    ? ("PUBLISHED" as const)
    : intent === "unpublish"
      ? ("DRAFT" as const)
      : (before ?? ("DRAFT" as const));
}
