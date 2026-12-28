// src/lib/admin/solution-actions.ts
// Write, publish, unpublish and delete solution areas (reordering: content-order-actions.ts).
// Staff can do everything except delete, which is for admins only. Photos uploaded into a
// solution are deleted from Cloudinary once no solution uses them any more.
"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { splitServiceLine } from "@/config/menus/solutions-menu";
import { toSlug } from "@/config/site";
import { releaseContentImages } from "@/lib/admin/content-images";
import { renameSolutionLinks } from "@/lib/admin/content-links";
import {
  type ContentFormState,
  changedSince,
  coverImageField,
  fieldErrorsOf,
  iconField,
  intentField,
  lines,
  nextStatus,
  SLUG,
  savedKindOf,
  singleFields,
  TO_FIX,
  tickedInOrder,
} from "@/lib/admin/content-schema";
import { requireAdmin, requireStaff } from "@/lib/auth/session";
import { blockers, solutionGaps } from "@/lib/content/gaps";
import { imagesOf, sanitizeDoc } from "@/lib/content/rich-text";
import {
  createUploadTicket,
  folderPart,
  UPLOAD_FOLDERS,
  type UploadTicket,
} from "@/lib/images/cloudinary";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "../../../generated/prisma/client";

const schema = z.object({
  id: z.string().optional(),
  name: z
    .string()
    .trim()
    .min(3, "Give the solution area a name")
    .max(80, "Keep the name under 80 characters"),
  slug: z.string().trim().toLowerCase().max(80).optional(),
  icon: iconField,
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
  coverImage: coverImageField,
  intent: intentField,
  updatedAt: z.string().optional(),
});

/** What a published solution can't do without; the other parts may follow later. */
const mustHave = (summary: string, jobs: number) =>
  solutionGaps({
    summary,
    jobs,
    text: true,
    outcomes: 1,
    cover: true,
    instruments: 1,
    guide: true,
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
  _prev: ContentFormState,
  formData: FormData,
): Promise<ContentFormState> {
  const staff = await requireStaff();
  const parsed = schema.safeParse(
    singleFields(formData, ["productCategories"]),
  );
  if (!parsed.success)
    return { error: TO_FIX, fieldErrors: fieldErrorsOf(parsed.error) };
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
      error: TO_FIX,
      fieldErrors: {
        slug: "Use letters, numbers and dashes, e.g. cable-testing",
      },
    };

  // Only real top-level categories
  const categorySlugs = new Set(
    (
      await prisma.category.findMany({
        where: { parentId: null },
        select: { slug: true },
      })
    ).map((c) => c.slug),
  );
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
    return {
      error: TO_FIX,
      fieldErrors: { coreService: "Pick a service from the list" },
    };

  const before = id
    ? await prisma.solution.findUnique({
        where: { id },
        select: {
          status: true,
          slug: true,
          coverImage: true,
          intro: true,
          productCategories: true,
          updatedAt: true,
        },
      })
    : null;
  if (id && !before) return { error: "This solution area no longer exists." };
  const changed = before && changedSince(v.updatedAt, before.updatedAt);
  if (changed) return { error: changed };
  const productCategories = tickedInOrder(
    formData,
    "productCategories",
    categorySlugs,
    before?.productCategories,
  );

  const status = nextStatus(v.intent, before?.status);

  // A published solution needs everything a visitor sees first
  const missing = blockers(mustHave(v.summary, v.services.length));
  if (status === "PUBLISHED" && Object.keys(missing).length)
    return {
      error: "Add the missing parts before publishing.",
      fieldErrors: missing,
    };

  const taken = await prisma.solution.findFirst({
    where: { slug, ...(id ? { NOT: { id } } : {}) },
    select: { id: true },
  });
  if (taken)
    return {
      error: TO_FIX,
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

  let saved: { id: string; updatedAt: Date };
  if (id) {
    saved = await prisma.$transaction(async (tx) => {
      const row = await tx.solution.update({
        where: { id },
        data,
        select: { id: true, updatedAt: true },
      });
      // Keep links from industries and services working when the address changes
      if (before && before.slug !== slug)
        await renameSolutionLinks(tx, before.slug, slug);
      return row;
    });
  } else {
    // New areas go to the end of the menu
    const last = await prisma.solution.aggregate({ _max: { sortOrder: true } });
    saved = await prisma.solution.create({
      data: {
        ...data,
        sortOrder: (last._max.sortOrder ?? 0) + 1,
        createdById: staff.id,
      },
      select: { id: true, updatedAt: true },
    });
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

  if (!id) redirect(`/admin/solutions/${saved.id}?created=1`);
  return {
    ok: true,
    saved: savedKindOf(v.intent, status),
    slug,
    updatedAt: saved.updatedAt.toISOString(),
  };
}

/** Puts a solution area on the website or takes it off, from the list. */
export async function showSolution(
  id: string,
  on: boolean,
): Promise<{ error?: string }> {
  const staff = await requireStaff();
  const s = await prisma.solution.findUnique({
    where: { id },
    select: { slug: true, summary: true, services: true },
  });
  if (!s) return { error: "This solution area no longer exists." };
  const [first] = Object.values(
    blockers(mustHave(s.summary, s.services.length)),
  );
  if (on && first) return { error: `${first}.` };
  await prisma.solution.update({
    where: { id },
    data: { status: on ? "PUBLISHED" : "DRAFT", updatedById: staff.id },
  });
  refreshSolutions([s.slug]);
  return {};
}

/** Deletes one. Goes back to the list, unless it was deleted from there (`stay`). */
export async function deleteSolution(
  id: string,
  stay = false,
): Promise<{ error?: string }> {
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
  if (stay) return {};
  redirect("/admin/solutions?deleted=1");
}
