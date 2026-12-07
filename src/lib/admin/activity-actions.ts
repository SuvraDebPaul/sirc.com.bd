// src/lib/admin/activity-actions.ts
// Write, publish, unpublish and delete field activities (reordering:
// content-order-actions.ts). Staff can do everything except delete, which is for admins
// only. Photos uploaded into an activity are deleted from Cloudinary once it no longer uses them.
"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { toSlug } from "@/config/site";
import { releaseContentImages } from "@/lib/admin/content-images";
import {
  coverImageField,
  fieldErrorsOf,
  intentField,
  nextStatus,
  SLUG,
  savedKindOf,
} from "@/lib/admin/content-schema";
import { requireAdmin, requireStaff } from "@/lib/auth/session";
import { imagesOf, isEmptyDoc, sanitizeDoc } from "@/lib/content/rich-text";
import {
  createUploadTicket,
  folderPart,
  UPLOAD_FOLDERS,
  type UploadTicket,
} from "@/lib/images/cloudinary";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "../../../generated/prisma/client";

export type ActivityFormState = {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  saved?: "draft" | "published" | "unpublished" | "updated";
  savedAt?: string;
  /** The web address as stored, so the form shows exactly what was saved. */
  slug?: string;
};

const schema = z.object({
  id: z.string().optional(),
  title: z
    .string()
    .trim()
    .min(3, "Give the activity a title")
    .max(100, "Keep the title under 100 characters"),
  slug: z.string().trim().toLowerCase().max(100).optional(),
  kind: z
    .string()
    .trim()
    .max(40, "Keep the label under 40 characters")
    .default(""),
  summary: z.string().trim().max(240, "Keep the summary under 240 characters"),
  body: z.string().max(400_000, "The text is too long to save"),
  relatedHref: z.string().trim().max(200).default(""),
  coverImage: coverImageField,
  intent: intentField,
});

/** The folder an activity's photos go in: sirc/activities/{activity}. */
const activityFolder = (slug: string) =>
  `${UPLOAD_FOLDERS.activities}/${folderPart(slug, "draft")}`;

/** Signed ticket for uploading a cover or a photo in the text. */
export async function getActivityImageTicket(
  slug: string,
): Promise<UploadTicket | { error: string }> {
  await requireStaff();
  const name = folderPart(toSlug(slug), "draft");
  return (
    createUploadTicket({
      folder: activityFolder(name),
      name,
      tags: ["activities"],
    }) ?? {
      error:
        "Uploads aren't set up yet. Add the Cloudinary keys to the environment.",
    }
  );
}

/** Uploaded in the editor but never saved into an activity (e.g. the photo was removed). */
export async function discardActivityImages(urls: string[]) {
  await requireStaff();
  await releaseContentImages("activities", urls.slice(0, 30));
}

function refreshActivities(slugs: string[]) {
  updateTag("activities");
  for (const s of slugs) updateTag(`activity:${s}`);
  refresh();
}

export async function saveActivity(
  _prev: ActivityFormState,
  formData: FormData,
): Promise<ActivityFormState> {
  const staff = await requireStaff();
  const parsed = schema.safeParse(
    Object.fromEntries([...formData.entries()].map(([k, v]) => [k, String(v)])),
  );
  if (!parsed.success)
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: fieldErrorsOf(parsed.error),
    };
  const v = parsed.data;
  const id = v.id || undefined;

  let raw: unknown;
  try {
    raw = JSON.parse(v.body || "null");
  } catch {
    return { error: "The text couldn't be read. Please try again." };
  }
  const body = sanitizeDoc(raw);

  const slug = v.slug ? toSlug(v.slug) : toSlug(v.title);
  if (!SLUG.test(slug))
    return {
      fieldErrors: {
        slug: "Use letters, numbers and dashes, e.g. transformer-testing",
      },
    };

  // "Learn more" link: an existing service or solution area
  if (v.relatedHref) {
    const [, kind, target] = v.relatedHref.split("/");
    const exists =
      kind === "services"
        ? await prisma.service.findUnique({
            where: { slug: target ?? "" },
            select: { id: true },
          })
        : kind === "solutions"
          ? await prisma.solution.findUnique({
              where: { slug: target ?? "" },
              select: { id: true },
            })
          : null;
    if (!exists || v.relatedHref !== `/${kind}/${target}`)
      return { fieldErrors: { relatedHref: "Pick a page from the list" } };
  }

  const before = id
    ? await prisma.fieldActivity.findUnique({
        where: { id },
        select: { status: true, slug: true, coverImage: true, body: true },
      })
    : null;
  if (id && !before) return { error: "This activity no longer exists." };

  const status = nextStatus(v.intent, before?.status);

  // A published activity needs everything a visitor sees first
  if (status === "PUBLISHED") {
    const missing: Record<string, string> = {};
    if (v.summary.length < 20)
      missing.summary = "Write a one-sentence summary (20+ characters)";
    if (isEmptyDoc(body)) missing.body = "Write what the job involves";
    if (Object.keys(missing).length)
      return {
        error: "Add the missing parts before publishing.",
        fieldErrors: missing,
      };
  }

  const taken = await prisma.fieldActivity.findFirst({
    where: { slug, ...(id ? { NOT: { id } } : {}) },
    select: { id: true },
  });
  if (taken)
    return {
      fieldErrors: { slug: "Another activity already uses this web address" },
    };

  const data = {
    slug,
    title: v.title,
    kind: v.kind,
    summary: v.summary,
    body: body as unknown as Prisma.InputJsonObject,
    relatedHref: v.relatedHref,
    coverImage: v.coverImage || null,
    status,
    updatedById: staff.id,
  };

  let savedId = id;
  if (id) {
    await prisma.fieldActivity.update({ where: { id }, data });
  } else {
    // New activities go to the end of the list
    const last = await prisma.fieldActivity.aggregate({
      _max: { sortOrder: true },
    });
    const created = await prisma.fieldActivity.create({
      data: {
        ...data,
        sortOrder: (last._max.sortOrder ?? 0) + 1,
        createdById: staff.id,
      },
      select: { id: true },
    });
    savedId = created.id;
  }

  // Photos taken out of the text (or a replaced cover) are deleted
  if (before) {
    const now = new Set([
      ...imagesOf(body),
      ...(data.coverImage ? [data.coverImage] : []),
    ]);
    const old = [
      ...imagesOf(sanitizeDoc(before.body)),
      ...(before.coverImage ? [before.coverImage] : []),
    ];
    await releaseContentImages(
      "activities",
      old.filter((u) => !now.has(u)),
    );
  }

  refreshActivities([
    slug,
    ...(before && before.slug !== slug ? [before.slug] : []),
  ]);

  if (!id) redirect(`/admin/activities/${savedId}?created=1`);
  return {
    ok: true,
    saved: savedKindOf(v.intent, status),
    savedAt: new Date().toISOString(),
    slug,
  };
}

export async function deleteActivity(id: string): Promise<{ error?: string }> {
  await requireAdmin();
  const a = await prisma.fieldActivity.findUnique({
    where: { id },
    select: { slug: true, coverImage: true, body: true },
  });
  if (!a) return { error: "This activity no longer exists." };
  await prisma.fieldActivity.delete({ where: { id } });
  await releaseContentImages("activities", [
    ...imagesOf(sanitizeDoc(a.body)),
    ...(a.coverImage ? [a.coverImage] : []),
  ]);
  refreshActivities([a.slug]);
  redirect("/admin/activities?deleted=1");
}
