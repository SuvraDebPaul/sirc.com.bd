// src/lib/admin/industry-actions.ts
// Write, publish, unpublish and delete industries (reordering: content-order-actions.ts).
// Staff can do everything except delete, which is for admins only. Photos uploaded into an
// industry are deleted from Cloudinary once no industry uses them any more.
"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { toSlug } from "@/config/site";
import { releaseContentImages } from "@/lib/admin/content-images";
import {
  coverImageField,
  fieldErrorsOf,
  iconField,
  intentField,
  nextStatus,
  SLUG,
  savedKindOf,
  singleFields,
  tickedInOrder,
} from "@/lib/admin/content-schema";
import { requireAdmin, requireStaff } from "@/lib/auth/session";
import { parsePairs } from "@/lib/content/pairs";
import { imagesOf, sanitizeDoc } from "@/lib/content/rich-text";
import {
  createUploadTicket,
  folderPart,
  UPLOAD_FOLDERS,
  type UploadTicket,
} from "@/lib/images/cloudinary";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "../../../generated/prisma/client";

export type IndustryFormState = {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  saved?: "draft" | "published" | "unpublished" | "updated";
  savedAt?: string;
  /** The web address as stored, so the form shows exactly what was saved. */
  slug?: string;
};

const REPEATED = ["products", "solutions", "services"];

const schema = z.object({
  id: z.string().optional(),
  name: z
    .string()
    .trim()
    .min(3, "Give the industry a name")
    .max(80, "Keep the name under 80 characters"),
  slug: z.string().trim().toLowerCase().max(80).optional(),
  icon: iconField,
  summary: z.string().trim().max(240, "Keep the summary under 240 characters"),
  intro: z.string().max(300_000, "The introduction is too long to save"),
  needs: z.string().max(40_000).default("[]"),
  highlightHref: z.string().trim().max(200).default(""),
  highlightTitle: z
    .string()
    .trim()
    .max(60, "Keep the card title under 60 characters")
    .default(""),
  highlightText: z
    .string()
    .trim()
    .max(80, "Keep the card text under 80 characters")
    .default(""),
  storyPost: z.string().trim().toLowerCase().max(100).default(""),
  coverImage: coverImageField,
  intent: intentField,
});

/** The folder an industry's photos go in: sirc/industries/{industry}. */
const industryFolder = (slug: string) =>
  `${UPLOAD_FOLDERS.industries}/${folderPart(slug, "draft")}`;

/** Signed ticket for uploading a cover or a photo in the introduction. */
export async function getIndustryImageTicket(
  slug: string,
): Promise<UploadTicket | { error: string }> {
  await requireStaff();
  const name = folderPart(toSlug(slug), "draft");
  return (
    createUploadTicket({
      folder: industryFolder(name),
      name,
      tags: ["industries"],
    }) ?? {
      error:
        "Uploads aren't set up yet. Add the Cloudinary keys to the environment.",
    }
  );
}

/** Uploaded in the editor but never saved into an industry (e.g. the photo was removed). */
export async function discardIndustryImages(urls: string[]) {
  await requireStaff();
  await releaseContentImages("industries", urls.slice(0, 30));
}

function refreshIndustries(slugs: string[]) {
  updateTag("industries");
  for (const s of slugs) updateTag(`industry:${s}`);
  refresh();
}

export async function saveIndustry(
  _prev: IndustryFormState,
  formData: FormData,
): Promise<IndustryFormState> {
  const staff = await requireStaff();
  const parsed = schema.safeParse(singleFields(formData, REPEATED));
  if (!parsed.success)
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: fieldErrorsOf(parsed.error),
    };
  const v = parsed.data;
  const id = v.id || undefined;

  let raw: unknown;
  try {
    raw = JSON.parse(v.intro || "null");
  } catch {
    return { error: "The introduction couldn't be read. Please try again." };
  }
  const intro = sanitizeDoc(raw);
  const needs = parsePairs(v.needs, { max: 12, title: 80, body: 400 });
  if (!needs) return { error: "The needs couldn't be read. Try again." };
  if (needs.some((n) => !n.title))
    return { fieldErrors: { needs: "Give every card a title, or remove it" } };

  const slug = v.slug ? toSlug(v.slug) : toSlug(v.name);
  if (!SLUG.test(slug))
    return {
      fieldErrors: { slug: "Use letters, numbers and dashes, e.g. oil-gas" },
    };

  const before = id
    ? await prisma.industry.findUnique({
        where: { id },
        select: {
          status: true,
          slug: true,
          coverImage: true,
          intro: true,
          products: true,
          solutions: true,
          services: true,
        },
      })
    : null;
  if (id && !before) return { error: "This industry no longer exists." };

  const [categories, solutions, services] = await Promise.all([
    prisma.category.findMany({
      select: { slug: true, name: true, parent: { select: { slug: true } } },
    }),
    prisma.solution.findMany({ select: { slug: true, name: true } }),
    prisma.service.findMany({ select: { slug: true, title: true } }),
  ]);
  // Products are "category" or "category/sub-category" references
  const productRefs = new Set(
    categories.map((c) => (c.parent ? `${c.parent.slug}/${c.slug}` : c.slug)),
  );
  const products = tickedInOrder(
    formData,
    "products",
    productRefs,
    before?.products,
  );
  const solutionSlugs = tickedInOrder(
    formData,
    "solutions",
    new Set(solutions.map((s) => s.slug)),
    before?.solutions,
  );
  const serviceSlugs = tickedInOrder(
    formData,
    "services",
    new Set(services.map((s) => s.slug)),
    before?.services,
  );

  // Menu card: a solution area, a service or a product category, named after it by default
  const targets = new Map<string, string>([
    ...solutions.map((s) => [`/solutions/${s.slug}`, s.name] as const),
    ...services.map((s) => [`/services/${s.slug}`, s.title] as const),
    ...categories
      .filter((c) => !c.parent)
      .map((c) => [`/category/${c.slug}`, c.name] as const),
  ]);
  if (v.highlightHref && !targets.has(v.highlightHref))
    return {
      fieldErrors: { highlightHref: "Pick a page from the list" },
    };
  const highlightTitle = v.highlightHref
    ? v.highlightTitle || targets.get(v.highlightHref) || ""
    : "";
  if (v.highlightHref && !highlightTitle)
    return { fieldErrors: { highlightTitle: "Give the menu card a title" } };

  const status = nextStatus(v.intent, before?.status);

  // A published industry needs everything a visitor sees first
  if (status === "PUBLISHED") {
    const missing: Record<string, string> = {};
    if (v.summary.length < 20)
      missing.summary = "Write a one-sentence summary (20+ characters)";
    if (needs.length === 0)
      missing.needs = "Add at least one card under Where we help";
    if (Object.keys(missing).length)
      return {
        error: "Add the missing parts before publishing.",
        fieldErrors: missing,
      };
  }

  const taken = await prisma.industry.findFirst({
    where: { slug, ...(id ? { NOT: { id } } : {}) },
    select: { id: true },
  });
  if (taken)
    return {
      fieldErrors: { slug: "Another industry already uses this web address" },
    };

  const data = {
    slug,
    name: v.name,
    icon: v.icon || null,
    summary: v.summary,
    intro: intro as unknown as Prisma.InputJsonObject,
    needs: needs as unknown as Prisma.InputJsonArray,
    products,
    solutions: solutionSlugs,
    services: serviceSlugs,
    highlightHref: v.highlightHref,
    highlightTitle,
    highlightText: v.highlightHref ? v.highlightText : "",
    storyPost: v.storyPost || null,
    coverImage: v.coverImage || null,
    status,
    updatedById: staff.id,
  };

  let savedId = id;
  if (id) {
    await prisma.industry.update({ where: { id }, data });
  } else {
    // New industries go to the end of the menu
    const last = await prisma.industry.aggregate({ _max: { sortOrder: true } });
    const created = await prisma.industry.create({
      data: {
        ...data,
        sortOrder: (last._max.sortOrder ?? 0) + 1,
        createdById: staff.id,
      },
      select: { id: true },
    });
    savedId = created.id;
  }

  // Photos taken out of the introduction (or a replaced cover) are deleted
  if (before) {
    const now = new Set([
      ...imagesOf(intro),
      ...(data.coverImage ? [data.coverImage] : []),
    ]);
    const old = [
      ...imagesOf(sanitizeDoc(before.intro)),
      ...(before.coverImage ? [before.coverImage] : []),
    ];
    await releaseContentImages(
      "industries",
      old.filter((u) => !now.has(u)),
    );
  }

  refreshIndustries([
    slug,
    ...(before && before.slug !== slug ? [before.slug] : []),
  ]);

  if (!id) redirect(`/admin/industries/${savedId}?created=1`);
  return {
    ok: true,
    saved: savedKindOf(v.intent, status),
    savedAt: new Date().toISOString(),
    slug,
  };
}

export async function deleteIndustry(id: string): Promise<{ error?: string }> {
  await requireAdmin();
  const i = await prisma.industry.findUnique({
    where: { id },
    select: { slug: true, coverImage: true, intro: true },
  });
  if (!i) return { error: "This industry no longer exists." };
  await prisma.industry.delete({ where: { id } });
  await releaseContentImages("industries", [
    ...imagesOf(sanitizeDoc(i.intro)),
    ...(i.coverImage ? [i.coverImage] : []),
  ]);
  refreshIndustries([i.slug]);
  redirect("/admin/industries?deleted=1");
}
