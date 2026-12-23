// src/lib/admin/solution-actions.ts
// Write, publish, unpublish and delete solution areas (reordering: content-order-actions.ts).
// Staff can do everything except delete, which is for admins only. Photos uploaded into a
// solution are deleted from Cloudinary once no solution uses them any more.
"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { isCategoryIconName } from "@/config/category-icons";
import { splitServiceLine } from "@/config/menus/solutions-menu";
import { toSlug } from "@/config/site";
import { releaseContentImages } from "@/lib/admin/content-images";
import { renameSolutionLinks } from "@/lib/admin/content-links";
import { requireAdmin, requireStaff } from "@/lib/auth/session";
import { imagesOf, sanitizeDoc } from "@/lib/content/rich-text";
import {
  createUploadTicket,
  folderPart,
  UPLOAD_FOLDERS,
  type UploadTicket,
} from "@/lib/images/cloudinary";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "../../../generated/prisma/client";

export type SolutionFormState = {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  saved?: "draft" | "published" | "unpublished" | "updated";
  savedAt?: string;
  /** The web address as stored, so the form shows exactly what was saved. */
  slug?: string;
};

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** One entry per line: trimmed, blank lines and repeats dropped. */
const lines = (max: number, maxLength: number, label: string) =>
  z
    .string()
    .max(20_000)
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

const schema = z.object({
  id: z.string().optional(),
  name: z
    .string()
    .trim()
    .min(3, "Give the solution area a name")
    .max(80, "Keep the name under 80 characters"),
  slug: z.string().trim().toLowerCase().max(80).optional(),
  icon: z
    .string()
    .default("")
    .refine((v) => !v || isCategoryIconName(v), "Pick an icon from the list"),
  summary: z.string().trim().max(240, "Keep the summary under 240 characters"),
  intro: z.string().max(300_000, "The introduction is too long to save"),
  services: lines(30, 260, "line").refine(
    (l) => l.every((x) => splitServiceLine(x).name.length <= 80),
    "Keep the name of each service (before the colon) under 80 characters",
  ),
  outcomes: lines(12, 120, "line"),
  coreService: z.string().trim().max(100).default(""),
  highlightCategory: z.string().trim().max(100).default(""),
  highlightText: z
    .string()
    .trim()
    .max(80, "Keep the menu card text under 80 characters")
    .default(""),
  storyPost: z.string().trim().toLowerCase().max(100).default(""),
  coverImage: z
    .string()
    .trim()
    .max(500)
    .refine(
      (v) => !v || /^https:\/\/\S+$/.test(v),
      "Use a secure link starting with https://",
    ),
  intent: z.enum(["save", "publish", "unpublish"]).default("save"),
});

/** The folder a solution's photos go in: sirc/solutions/{solution}. */
const solutionFolder = (slug: string) =>
  `${UPLOAD_FOLDERS.solutions}/${folderPart(slug, "draft")}`;

/** Signed ticket for uploading a cover or a photo in the introduction. */
export async function getSolutionImageTicket(
  slug: string,
): Promise<UploadTicket | { error: string }> {
  await requireStaff();
  const name = folderPart(toSlug(slug), "draft");
  return (
    createUploadTicket({
      folder: solutionFolder(name),
      name,
      tags: ["solutions"],
    }) ?? {
      error:
        "Uploads aren't set up yet. Add the Cloudinary keys to the environment.",
    }
  );
}

/** Uploaded in the editor but never saved into a solution (e.g. the photo was removed). */
export async function discardSolutionImages(urls: string[]) {
  await requireStaff();
  await releaseContentImages("solutions", urls.slice(0, 30));
}

function refreshSolutions(slugs: string[]) {
  updateTag("solutions");
  for (const s of slugs) updateTag(`solution:${s}`);
  refresh();
}

export async function saveSolution(
  _prev: SolutionFormState,
  formData: FormData,
): Promise<SolutionFormState> {
  const staff = await requireStaff();
  const parsed = schema.safeParse(
    Object.fromEntries(
      [...formData.entries()]
        .filter(([k]) => k !== "productCategories")
        .map(([k, v]) => [k, String(v)]),
    ),
  );
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues)
      fieldErrors[String(issue.path[0] ?? "form")] ??= issue.message;
    return { error: "Please fix the highlighted fields.", fieldErrors };
  }
  const v = parsed.data;
  const id = v.id || undefined;

  let raw: unknown;
  try {
    raw = JSON.parse(v.intro || "null");
  } catch {
    return { error: "The introduction couldn't be read. Please try again." };
  }
  const intro = sanitizeDoc(raw);

  const slug = v.slug ? toSlug(v.slug) : toSlug(v.name);
  if (!SLUG.test(slug))
    return {
      fieldErrors: {
        slug: "Use letters, numbers and dashes, e.g. cable-testing",
      },
    };

  // Only real top-level categories, in the order they were ticked
  const categorySlugs = new Set(
    (
      await prisma.category.findMany({
        where: { parentId: null },
        select: { slug: true },
      })
    ).map((c) => c.slug),
  );
  const productCategories = [
    ...new Set(formData.getAll("productCategories").map(String)),
  ].filter((s) => categorySlugs.has(s));
  const highlightCategory =
    v.highlightCategory && categorySlugs.has(v.highlightCategory)
      ? v.highlightCategory
      : null;
  // Any core service, drafts included (the public page only shows it once it's published)
  if (
    v.coreService &&
    !(await prisma.service.findUnique({
      where: { slug: v.coreService },
      select: { id: true },
    }))
  )
    return { fieldErrors: { coreService: "Pick a service from the list" } };

  const before = id
    ? await prisma.solution.findUnique({
        where: { id },
        select: { status: true, slug: true, coverImage: true, intro: true },
      })
    : null;
  if (id && !before) return { error: "This solution area no longer exists." };

  const status =
    v.intent === "publish"
      ? "PUBLISHED"
      : v.intent === "unpublish"
        ? "DRAFT"
        : (before?.status ?? "DRAFT");

  // A published solution needs everything a visitor sees first
  if (status === "PUBLISHED") {
    const missing: Record<string, string> = {};
    if (v.summary.length < 20)
      missing.summary = "Write a one-sentence summary (20+ characters)";
    if (v.services.length === 0)
      missing.services = "List at least one service under What we do";
    if (Object.keys(missing).length)
      return {
        error: "Add the missing parts before publishing.",
        fieldErrors: missing,
      };
  }

  const taken = await prisma.solution.findFirst({
    where: { slug, ...(id ? { NOT: { id } } : {}) },
    select: { id: true },
  });
  if (taken)
    return {
      fieldErrors: {
        slug: "Another solution area already uses this web address",
      },
    };

  const data = {
    slug,
    name: v.name,
    icon: v.icon || null,
    summary: v.summary,
    intro: intro as unknown as Prisma.InputJsonObject,
    services: v.services,
    outcomes: v.outcomes,
    productCategories,
    coreService: v.coreService || null,
    highlightCategory,
    highlightText: v.highlightText,
    storyPost: v.storyPost || null,
    coverImage: v.coverImage || null,
    status,
    updatedById: staff.id,
  } as const;

  let savedId = id;
  if (id) {
    await prisma.$transaction(async (tx) => {
      await tx.solution.update({ where: { id }, data });
      // Keep links from industries and services working when the address changes
      if (before && before.slug !== slug)
        await renameSolutionLinks(tx, before.slug, slug);
    });
  } else {
    // New areas go to the end of the menu
    const last = await prisma.solution.aggregate({ _max: { sortOrder: true } });
    const created = await prisma.solution.create({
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
      "solutions",
      old.filter((u) => !now.has(u)),
    );
  }

  if (before && before.slug !== slug) {
    updateTag("services");
    updateTag("industries");
    updateTag("activities");
  }
  refreshSolutions([
    slug,
    ...(before && before.slug !== slug ? [before.slug] : []),
  ]);

  if (!id) redirect(`/admin/solutions/${savedId}?created=1`);
  return {
    ok: true,
    saved:
      v.intent === "publish"
        ? "published"
        : v.intent === "unpublish"
          ? "unpublished"
          : status === "PUBLISHED"
            ? "updated"
            : "draft",
    savedAt: new Date().toISOString(),
    slug,
  };
}

export async function deleteSolution(id: string): Promise<{ error?: string }> {
  await requireAdmin();
  const s = await prisma.solution.findUnique({
    where: { id },
    select: { slug: true, coverImage: true, intro: true },
  });
  if (!s) return { error: "This solution area no longer exists." };
  await prisma.solution.delete({ where: { id } });
  await releaseContentImages("solutions", [
    ...imagesOf(sanitizeDoc(s.intro)),
    ...(s.coverImage ? [s.coverImage] : []),
  ]);
  refreshSolutions([s.slug]);
  redirect("/admin/solutions?deleted=1");
}
