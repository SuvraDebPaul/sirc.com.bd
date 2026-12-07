// src/lib/admin/legal-actions.ts
// Saves a policy page (/privacy, /terms, /returns). Admins only.
"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { fieldErrorsOf } from "@/lib/admin/content-schema";
import { isLegalSlug } from "@/lib/admin/legal";
import { requireAdmin } from "@/lib/auth/session";
import { isEmptyDoc, sanitizeDoc } from "@/lib/content/rich-text";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "../../../generated/prisma/client";

export type LegalFormState = {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  savedAt?: string;
};

const schema = z.object({
  slug: z.string(),
  title: z
    .string()
    .trim()
    .min(3, "Give the page a title")
    .max(80, "Keep the title under 80 characters"),
  summary: z
    .string()
    .trim()
    .min(20, "Write a one-sentence summary (20+ characters)")
    .max(240, "Keep the summary under 240 characters"),
  body: z.string().max(400_000, "The text is too long to save"),
  /** "on" moves the "Last updated" date to today; off for small fixes. */
  bumpDate: z.string().optional(),
});

export async function saveLegalPage(
  _prev: LegalFormState,
  formData: FormData,
): Promise<LegalFormState> {
  const admin = await requireAdmin();
  const parsed = schema.safeParse(
    Object.fromEntries([...formData.entries()].map(([k, v]) => [k, String(v)])),
  );
  if (!parsed.success)
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: fieldErrorsOf(parsed.error),
    };
  const v = parsed.data;
  if (!isLegalSlug(v.slug)) return { error: "Unknown policy page." };

  let raw: unknown;
  try {
    raw = JSON.parse(v.body || "null");
  } catch {
    return { error: "The text couldn't be read. Please try again." };
  }
  const body = sanitizeDoc(raw);
  if (isEmptyDoc(body))
    return { fieldErrors: { body: "The policy text can't be empty" } };

  const before = await prisma.legalPage.findUnique({
    where: { slug: v.slug },
    select: { updatedAt: true },
  });
  const data = {
    title: v.title,
    summary: v.summary,
    body: body as unknown as Prisma.InputJsonObject,
    updatedById: admin.id,
    // Small fixes keep the date visitors see
    ...(v.bumpDate !== "on" && before ? { updatedAt: before.updatedAt } : {}),
  };
  await prisma.legalPage.upsert({
    where: { slug: v.slug },
    update: data,
    create: { slug: v.slug, ...data },
  });

  updateTag(`legal:${v.slug}`);
  refresh();
  return { ok: true, savedAt: new Date().toISOString() };
}
