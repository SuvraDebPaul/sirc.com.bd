// src/lib/admin/website/legal-actions.ts
// Saves a policy (/privacy, /terms, /returns). Admins only; it's on the website right away.
"use server";

import type { Prisma } from "@db/client";
import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { blockers, policyGaps } from "@/lib/content/gaps";
import { isEmptyDoc, sanitizeDoc } from "@/lib/content/rich-text";
import { TO_FIX } from "@/lib/forms/to-fix";
import { prisma } from "@/lib/prisma";
import {
  type ContentFormState,
  changedSince,
  fieldErrorsOf,
  singleFields,
} from "./content-schema";
import { isLegalSlug, policyVersion } from "./legal";

const schema = z.object({
  /** Which one: its web address. */
  id: z.string(),
  title: z
    .string()
    .trim()
    .min(3, "Give the page a title")
    .max(80, "Keep the title under 80 characters"),
  summary: z.string().trim().max(240, "Keep the summary under 240 characters"),
  body: z.string().max(400_000, "The text is too long to save"),
  /** "keep" leaves the date that customers see, for small corrections. */
  date: z.enum(["today", "keep"]).default("today"),
  updatedAt: z.string().optional(),
});

export async function savePolicy(
  _prev: ContentFormState,
  formData: FormData,
): Promise<ContentFormState> {
  const admin = await requireAdmin();
  const parsed = schema.safeParse(singleFields(formData, []));
  if (!parsed.success)
    return { error: TO_FIX, fieldErrors: fieldErrorsOf(parsed.error) };
  const v = parsed.data;
  if (!isLegalSlug(v.id)) return { error: "This policy doesn't exist." };

  let raw: unknown;
  try {
    raw = JSON.parse(v.body || "null");
  } catch {
    return { error: "The text couldn't be read. Please try again." };
  }
  const body = sanitizeDoc(raw);
  const missing = blockers(
    policyGaps({ summary: v.summary, text: !isEmptyDoc(body) }),
  );
  if (Object.keys(missing).length)
    return { error: TO_FIX, fieldErrors: missing };

  const before = await prisma.legalPage.findUnique({ where: { slug: v.id } });
  const changed = changedSince(v.updatedAt, policyVersion(before));
  if (changed) return { error: changed };

  const data = {
    title: v.title,
    summary: v.summary,
    body: body as unknown as Prisma.InputJsonObject,
    updatedById: admin.id,
    updatedAt: v.date === "keep" && before ? before.updatedAt : new Date(),
  };
  const saved = await prisma.legalPage.upsert({
    where: { slug: v.id },
    update: data,
    create: { slug: v.id, ...data },
  });

  updateTag(`legal:${v.id}`);
  refresh();
  return {
    ok: true,
    saved: before ? "updated" : "published",
    updatedAt: policyVersion(saved),
  };
}
