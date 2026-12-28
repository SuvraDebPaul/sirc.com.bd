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

/** What a save tells the form. */
export type ContentFormState = {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  /** What the save did, for the confirmation line. */
  saved?: ReturnType<typeof savedKindOf>;
  /** The web address as stored, so the form shows exactly what was saved. */
  slug?: string;
  /** For the next save, to notice when someone else saved in between. */
  updatedAt?: string;
};

export const TO_FIX = "Please fix the highlighted fields.";

/** Someone else saved it after this form was opened. */
export const changedSince = (opened: string | undefined, now: Date | string) =>
  opened && opened !== (typeof now === "string" ? now : now.toISOString())
    ? "Someone else saved changes here after you opened it. Copy what you wrote, then reload the page."
    : undefined;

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

/** The values of a repeated field in the order they were sent, without unknown ones. */
export const postedInOrder = (
  formData: FormData,
  name: string,
  allowed: Set<string>,
) => [
  ...new Set(
    formData
      .getAll(name)
      .map(String)
      .filter((v) => allowed.has(v)),
  ),
];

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
