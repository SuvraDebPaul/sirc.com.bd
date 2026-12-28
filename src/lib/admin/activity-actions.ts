// src/lib/admin/activity-actions.ts
// Write, publish, unpublish and delete field activities (reordering:
// content-order-actions.ts). Staff can do everything except delete, which is for admins
// only. Photos uploaded into an activity are deleted from Cloudinary once no activity uses them.
"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { toSlug } from "@/config/site";
import { linkTargets } from "@/lib/admin/activities";
import { releaseContentImages } from "@/lib/admin/content-images";
import {
  type ContentFormState,
  changedSince,
  coverImageField,
  fieldErrorsOf,
  intentField,
  nextStatus,
  SLUG,
  savedKindOf,
  singleFields,
  TO_FIX,
} from "@/lib/admin/content-schema";
import { requireAdmin, requireStaff } from "@/lib/auth/session";
import { activityGaps, blockers } from "@/lib/content/gaps";
import { imagesOf, isEmptyDoc, sanitizeDoc } from "@/lib/content/rich-text";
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
  title: z
    .string()
    .trim()
    .min(3, "Give the activity a title")
    .max(100, "Keep the title under 100 characters"),
  slug: z.string().trim().toLowerCase().max(100).optional(),
  kind: z.string().trim().max(40, "Keep it under 40 characters").default(""),
  summary: z.string().trim().max(240, "Keep the summary under 240 characters"),
  body: z.string().max(400_000, "The text is too long to save"),
  relatedHref: z.string().trim().max(200).default(""),
  coverImage: coverImageField,
  intent: intentField,
  updatedAt: z.string().optional(),
});

/** What a published activity can't do without; the other parts may follow later. */
const mustHave = (summary: string, body: Parameters<typeof isEmptyDoc>[0]) =>
  activityGaps({
    summary,
    text: !isEmptyDoc(body),
    kind: "Audit",
    cover: true,
    link: true,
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
  _prev: ContentFormState,
  formData: FormData,
): Promise<ContentFormState> {
  const staff = await requireStaff();
  const parsed = schema.safeParse(singleFields(formData, []));
  if (!parsed.success)
    return { error: TO_FIX, fieldErrors: fieldErrorsOf(parsed.error) };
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
      error: TO_FIX,
      fieldErrors: {
        slug: "Use letters, numbers and dashes, e.g. transformer-testing",
      },
    };

  if (
    v.relatedHref &&
    !(await linkTargets()).some((t) => t.href === v.relatedHref)
  )
    return {
      error: TO_FIX,
      fieldErrors: { relatedHref: "This page no longer exists. Pick another" },
    };

  const before = id
    ? await prisma.fieldActivity.findUnique({
        where: { id },
        select: {
          status: true,
          slug: true,
          updatedAt: true,
          coverImage: true,
          body: true,
        },
      })
    : null;
  if (id && !before) return { error: "This activity no longer exists." };
  const changed = before && changedSince(v.updatedAt, before.updatedAt);
  if (changed) return { error: changed };

  const status = nextStatus(v.intent, before?.status);

  // A published activity needs everything a visitor sees first
  const missing = blockers(mustHave(v.summary, body));
  if (status === "PUBLISHED" && Object.keys(missing).length)
    return {
      error: "Add the missing parts before publishing.",
      fieldErrors: missing,
    };

  const taken = await prisma.fieldActivity.findFirst({
    where: { slug, ...(id ? { NOT: { id } } : {}) },
    select: { id: true },
  });
  if (taken)
    return {
      error: TO_FIX,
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

  let saved: { id: string; updatedAt: Date };
  if (id) {
    saved = await prisma.fieldActivity.update({
      where: { id },
      data,
      select: { id: true, updatedAt: true },
    });
  } else {
    // New activities go to the end of the list
    const last = await prisma.fieldActivity.aggregate({
      _max: { sortOrder: true },
    });
    saved = await prisma.fieldActivity.create({
      data: {
        ...data,
        sortOrder: (last._max.sortOrder ?? 0) + 1,
        createdById: staff.id,
      },
      select: { id: true, updatedAt: true },
    });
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

  if (!id) redirect(`/admin/activities/${saved.id}?created=1`);
  return {
    ok: true,
    saved: savedKindOf(v.intent, status),
    slug,
    updatedAt: saved.updatedAt.toISOString(),
  };
}

/** Puts an activity on the website or takes it off, from the list. */
export async function showActivity(
  id: string,
  on: boolean,
): Promise<{ error?: string }> {
  const staff = await requireStaff();
  const a = await prisma.fieldActivity.findUnique({
    where: { id },
    select: { slug: true, summary: true, body: true },
  });
  if (!a) return { error: "This activity no longer exists." };
  const [first] = Object.values(
    blockers(mustHave(a.summary, sanitizeDoc(a.body))),
  );
  if (on && first) return { error: `${first}.` };
  await prisma.fieldActivity.update({
    where: { id },
    data: { status: on ? "PUBLISHED" : "DRAFT", updatedById: staff.id },
  });
  refreshActivities([a.slug]);
  return {};
}

/** Deletes one. Goes back to the list, unless it was deleted from there (`stay`). */
export async function deleteActivity(
  id: string,
  stay = false,
): Promise<{ error?: string }> {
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
  if (stay) return {};
  redirect("/admin/activities?deleted=1");
}
