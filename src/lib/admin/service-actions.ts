// src/lib/admin/service-actions.ts
// Write, publish, unpublish and delete core services (reordering: content-order-actions.ts).
// Staff can do everything except delete, which is for admins only. Photos uploaded into a
// service are deleted from Cloudinary once no service uses them any more.
"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { toSlug } from "@/config/site";
import { releaseContentImages } from "@/lib/admin/content-images";
import { renameServiceLinks } from "@/lib/admin/content-links";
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
import { blockers, serviceGaps } from "@/lib/content/gaps";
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

const REPEATED = ["productCategories", "solutions"];

const schema = z.object({
  id: z.string().optional(),
  title: z
    .string()
    .trim()
    .min(3, "Give the service a name")
    .max(80, "Keep the name under 80 characters"),
  slug: z.string().trim().toLowerCase().max(80).optional(),
  icon: iconField,
  summary: z.string().trim().max(240, "Keep the summary under 240 characters"),
  overview: z.string().max(300_000, "The overview is too long to save"),
  scope: lines(20, 160, "line"),
  deliverables: lines(12, 160, "line"),
  process: z.string().max(40_000).default("[]"),
  faqs: z.string().max(60_000).default("[]"),
  coverImage: coverImageField,
  intent: intentField,
  updatedAt: z.string().optional(),
});

/** What a published service can't do without; the other parts may follow later. */
const mustHave = (summary: string, scope: number) =>
  serviceGaps({
    summary,
    scope,
    text: true,
    receives: 1,
    steps: 1,
    questions: 1,
    cover: true,
    instruments: 1,
    areas: 1,
  });

/** The folder a service's photos go in: sirc/services/{service}. */
const serviceFolder = (slug: string) =>
  `${UPLOAD_FOLDERS.services}/${folderPart(slug, "draft")}`;

/** Signed ticket for uploading a cover or a photo in the overview. */
export async function getServiceImageTicket(
  slug: string,
): Promise<UploadTicket | { error: string }> {
  await requireStaff();
  const name = folderPart(toSlug(slug), "draft");
  return (
    createUploadTicket({
      folder: serviceFolder(name),
      name,
      tags: ["services"],
    }) ?? {
      error:
        "Uploads aren't set up yet. Add the Cloudinary keys to the environment.",
    }
  );
}

/** Uploaded in the editor but never saved into a service (e.g. the photo was removed). */
export async function discardServiceImages(urls: string[]) {
  await requireStaff();
  await releaseContentImages("services", urls.slice(0, 30));
}

function refreshServices(slugs: string[]) {
  updateTag("services");
  for (const s of slugs) updateTag(`service:${s}`);
  refresh();
}

export async function saveService(
  _prev: ContentFormState,
  formData: FormData,
): Promise<ContentFormState> {
  const staff = await requireStaff();
  const parsed = schema.safeParse(singleFields(formData, REPEATED));
  if (!parsed.success)
    return { error: TO_FIX, fieldErrors: fieldErrorsOf(parsed.error) };
  const v = parsed.data;
  const id = v.id || undefined;

  let raw: unknown;
  try {
    raw = JSON.parse(v.overview || "null");
  } catch {
    return { error: "The overview couldn't be read. Please try again." };
  }
  const overview = sanitizeDoc(raw);
  const process = parsePairs(v.process, { max: 12 });
  const faqs = parsePairs(v.faqs, { max: 20 });
  if (!process || !faqs)
    return { error: "The steps or questions couldn't be read. Try again." };
  if (process.some((p) => !p.title))
    return {
      error: TO_FIX,
      fieldErrors: { process: "Give every step a title" },
    };
  if (faqs.some((p) => !p.title || !p.body))
    return {
      error: TO_FIX,
      fieldErrors: { faqs: "Give every question an answer, or remove it" },
    };

  const slug = v.slug ? toSlug(v.slug) : toSlug(v.title);
  if (!SLUG.test(slug))
    return {
      error: TO_FIX,
      fieldErrors: {
        slug: "Use letters, numbers and dashes, e.g. calibration",
      },
    };

  const before = id
    ? await prisma.service.findUnique({
        where: { id },
        select: {
          status: true,
          slug: true,
          updatedAt: true,
          coverImage: true,
          overview: true,
          productCategories: true,
          solutions: true,
        },
      })
    : null;
  if (id && !before) return { error: "This service no longer exists." };
  const changed = before && changedSince(v.updatedAt, before.updatedAt);
  if (changed) return { error: changed };

  const [categories, solutions] = await Promise.all([
    prisma.category.findMany({
      where: { parentId: null },
      select: { slug: true },
    }),
    prisma.solution.findMany({ select: { slug: true } }),
  ]);
  const productCategories = tickedInOrder(
    formData,
    "productCategories",
    new Set(categories.map((c) => c.slug)),
    before?.productCategories,
  );
  const solutionSlugs = tickedInOrder(
    formData,
    "solutions",
    new Set(solutions.map((s) => s.slug)),
    before?.solutions,
  );

  const status = nextStatus(v.intent, before?.status);

  // A published service needs everything a visitor sees first
  const missing = blockers(mustHave(v.summary, v.scope.length));
  if (status === "PUBLISHED" && Object.keys(missing).length)
    return {
      error: "Add the missing parts before publishing.",
      fieldErrors: missing,
    };

  const taken = await prisma.service.findFirst({
    where: { slug, ...(id ? { NOT: { id } } : {}) },
    select: { id: true },
  });
  if (taken)
    return {
      error: TO_FIX,
      fieldErrors: { slug: "Another service already uses this web address" },
    };

  const data = {
    slug,
    title: v.title,
    icon: v.icon || null,
    summary: v.summary,
    overview: overview as unknown as Prisma.InputJsonObject,
    scope: v.scope,
    deliverables: v.deliverables,
    process: process as unknown as Prisma.InputJsonArray,
    faqs: faqs as unknown as Prisma.InputJsonArray,
    productCategories,
    solutions: solutionSlugs,
    coverImage: v.coverImage || null,
    status,
    updatedById: staff.id,
  };

  let saved: { id: string; updatedAt: Date };
  if (id) {
    saved = await prisma.$transaction(async (tx) => {
      const row = await tx.service.update({
        where: { id },
        data,
        select: { id: true, updatedAt: true },
      });
      // Keep links from solutions and industries working when the address changes
      if (before && before.slug !== slug) {
        await renameServiceLinks(tx, before.slug, slug);
      }
      return row;
    });
  } else {
    // New services go to the end of the list
    const last = await prisma.service.aggregate({ _max: { sortOrder: true } });
    saved = await prisma.service.create({
      data: {
        ...data,
        sortOrder: (last._max.sortOrder ?? 0) + 1,
        createdById: staff.id,
      },
      select: { id: true, updatedAt: true },
    });
  }

  // Photos taken out of the overview (or a replaced cover) are deleted
  if (before) {
    const now = new Set([
      ...imagesOf(overview),
      ...(data.coverImage ? [data.coverImage] : []),
    ]);
    const old = [
      ...imagesOf(sanitizeDoc(before.overview)),
      ...(before.coverImage ? [before.coverImage] : []),
    ];
    await releaseContentImages(
      "services",
      old.filter((u) => !now.has(u)),
    );
  }

  if (before && before.slug !== slug) {
    updateTag("solutions");
    updateTag("industries");
    updateTag("activities");
  }
  refreshServices([
    slug,
    ...(before && before.slug !== slug ? [before.slug] : []),
  ]);

  if (!id) redirect(`/admin/services/${saved.id}?created=1`);
  return {
    ok: true,
    saved: savedKindOf(v.intent, status),
    slug,
    updatedAt: saved.updatedAt.toISOString(),
  };
}

/** Puts a service on the website or takes it off, from the list. */
export async function showService(
  id: string,
  on: boolean,
): Promise<{ error?: string }> {
  const staff = await requireStaff();
  const s = await prisma.service.findUnique({
    where: { id },
    select: { slug: true, summary: true, scope: true },
  });
  if (!s) return { error: "This service no longer exists." };
  const [first] = Object.values(blockers(mustHave(s.summary, s.scope.length)));
  if (on && first) return { error: `${first}.` };
  await prisma.service.update({
    where: { id },
    data: { status: on ? "PUBLISHED" : "DRAFT", updatedById: staff.id },
  });
  refreshServices([s.slug]);
  return {};
}

/** Deletes one. Goes back to the list, unless it was deleted from there (`stay`). */
export async function deleteService(
  id: string,
  stay = false,
): Promise<{ error?: string }> {
  await requireAdmin();
  const s = await prisma.service.findUnique({
    where: { id },
    select: { slug: true, coverImage: true, overview: true },
  });
  if (!s) return { error: "This service no longer exists." };
  await prisma.service.delete({ where: { id } });
  await releaseContentImages("services", [
    ...imagesOf(sanitizeDoc(s.overview)),
    ...(s.coverImage ? [s.coverImage] : []),
  ]);
  refreshServices([s.slug]);
  if (stay) return {};
  redirect("/admin/services?deleted=1");
}
