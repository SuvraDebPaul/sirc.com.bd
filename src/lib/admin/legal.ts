// src/lib/admin/legal.ts
// Back-office reads for the policy pages (/admin/legal). Admins only.
import "server-only";
import { io } from "next/cache";
import { requireAdmin } from "@/lib/auth/session";
import { LEGAL_SLUGS, type LegalSlug } from "@/lib/content/legal";
import { type RichDoc, sanitizeDoc } from "@/lib/content/rich-text";
import { prisma } from "@/lib/prisma";

export const isLegalSlug = (v: string): v is LegalSlug =>
  (LEGAL_SLUGS as readonly string[]).includes(v);

export async function listLegalPages() {
  await requireAdmin();
  await io();
  const rows = await prisma.legalPage.findMany({
    select: { slug: true, title: true, summary: true, updatedAt: true },
  });
  // Always the fixed set, in footer order (a missing row can still be written)
  return LEGAL_SLUGS.map(
    (slug) =>
      rows.find((r) => r.slug === slug) ?? {
        slug,
        title: slug,
        summary: "",
        updatedAt: null,
      },
  );
}

export type LegalForEdit = {
  slug: LegalSlug;
  title: string;
  summary: string;
  body: RichDoc;
  updatedAt: Date | null;
};

export async function getLegalForEdit(slug: LegalSlug): Promise<LegalForEdit> {
  await requireAdmin();
  await io();
  const d = await prisma.legalPage.findUnique({ where: { slug } });
  return {
    slug,
    title: d?.title ?? "",
    summary: d?.summary ?? "",
    body: sanitizeDoc(d?.body),
    updatedAt: d?.updatedAt ?? null,
  };
}
