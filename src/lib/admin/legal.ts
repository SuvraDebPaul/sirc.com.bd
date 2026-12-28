// src/lib/admin/legal.ts
// Back-office reads for the policies (/admin/legal). Admins only.
import "server-only";
import { createHash } from "node:crypto";
import { io } from "next/cache";
import { requireAdmin } from "@/lib/auth/session";
import { LEGAL_SLUGS, type LegalSlug } from "@/lib/content/legal";
import {
  isEmptyDoc,
  type RichDoc,
  readMinutesOf,
  sanitizeDoc,
} from "@/lib/content/rich-text";
import { prisma } from "@/lib/prisma";
import { dhakaToday } from "@/lib/quotations/dates";

export const isLegalSlug = (v: string): v is LegalSlug =>
  (LEGAL_SLUGS as readonly string[]).includes(v);

/** For a policy that has no text in the database yet. */
const names: Record<LegalSlug, string> = {
  privacy: "Privacy policy",
  terms: "Terms of service",
  returns: "Returns & refunds",
};

/**
 * Tells one save from the next. Not by the time: small corrections keep the date that
 * customers see, and that's the only time there is.
 */
export const policyVersion = (
  p: { title: string; summary: string; body: unknown } | null,
) =>
  p
    ? createHash("sha256")
        .update(JSON.stringify([p.title, p.summary, p.body]))
        .digest("hex")
        .slice(0, 16)
    : "new";

/** The policies, in the order of the links at the bottom of the website. */
export async function listPolicies() {
  await requireAdmin();
  await io();
  const rows = await prisma.legalPage.findMany();
  return LEGAL_SLUGS.map((slug) => {
    const p = rows.find((r) => r.slug === slug);
    const body = sanitizeDoc(p?.body);
    return {
      slug,
      title: p?.title ?? names[slug],
      summary: p?.summary ?? "",
      minutes: isEmptyDoc(body) ? 0 : readMinutesOf(body),
      day: p ? dhakaToday(p.updatedAt) : null,
    };
  });
}

export type PolicyForEdit = {
  slug: LegalSlug;
  title: string;
  summary: string;
  body: RichDoc;
  /** The date customers see ("2026-12-06"); null when it isn't written yet. */
  day: string | null;
  today: string;
  version: string;
};

export async function getPolicyForEdit(
  slug: LegalSlug,
): Promise<PolicyForEdit> {
  await requireAdmin();
  await io();
  const p = await prisma.legalPage.findUnique({ where: { slug } });
  return {
    slug,
    title: p?.title ?? names[slug],
    summary: p?.summary ?? "",
    body: sanitizeDoc(p?.body),
    day: p ? dhakaToday(p.updatedAt) : null,
    today: dhakaToday(),
    version: policyVersion(p),
  };
}
