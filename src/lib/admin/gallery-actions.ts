// src/lib/admin/gallery-actions.ts
// Write, publish, unpublish and delete gallery albums (reordering:
// content-order-actions.ts). Staff can do everything except delete an album, which is for
// admins only; staff may remove photos. Photos taken out of an album are deleted from
// Cloudinary once no album uses them.
"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { MAX_ALBUM_PHOTOS } from "@/config/gallery";
import { toSlug } from "@/config/site";
import { releaseContentImages } from "@/lib/admin/content-images";
import {
  type ContentFormState,
  changedSince,
  fieldErrorsOf,
  intentField,
  nextStatus,
  SLUG,
  savedKindOf,
  singleFields,
  TO_FIX,
} from "@/lib/admin/content-schema";
import { requireAdmin, requireStaff } from "@/lib/auth/session";
import { type GalleryPhoto, sanitizePhotos } from "@/lib/content/gallery";
import { albumGaps, blockers } from "@/lib/content/gaps";
import {
  createUploadTicket,
  folderPart,
  UPLOAD_FOLDERS,
  type UploadTicket,
} from "@/lib/images/cloudinary";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  id: z.string().optional(),
  title: z
    .string()
    .trim()
    .min(3, "Give the album a title")
    .max(60, "Keep the title under 60 characters"),
  slug: z.string().trim().toLowerCase().max(60).optional(),
  summary: z
    .string()
    .trim()
    .max(240, "Keep the summary under 240 characters")
    .default(""),
  photos: z.string().max(100_000).default("[]"),
  intent: intentField,
  updatedAt: z.string().optional(),
});

/** What a published album can't do without; captions and a summary may follow later. */
const mustHave = (photos: GalleryPhoto[]) =>
  albumGaps({
    summary: "Later",
    photos: photos.length,
    captions: photos.length,
  });

/** Signed ticket for uploading photos into sirc/gallery/{album}. */
export async function getAlbumImageTicket(
  slug: string,
): Promise<UploadTicket | { error: string }> {
  await requireStaff();
  const name = folderPart(toSlug(slug), "draft");
  return (
    createUploadTicket({
      folder: `${UPLOAD_FOLDERS.gallery}/${name}`,
      name,
      tags: ["gallery"],
    }) ?? {
      error:
        "Uploads aren't set up yet. Add the Cloudinary keys to the environment.",
    }
  );
}

/** Uploaded in the form but never saved into an album (e.g. removed before saving). */
export async function discardAlbumImages(urls: string[]) {
  await requireStaff();
  await releaseContentImages("gallery", urls.slice(0, MAX_ALBUM_PHOTOS));
}

function refreshGallery() {
  updateTag("gallery");
  refresh();
}

export async function saveAlbum(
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
    raw = JSON.parse(v.photos || "[]");
  } catch {
    return { error: "The photo list couldn't be read. Please try again." };
  }
  // Drop repeats; keep the order chosen in the form
  const seen = new Set<string>();
  const photos = sanitizePhotos(raw).filter(
    (p) => !seen.has(p.url) && Boolean(seen.add(p.url)),
  );

  const slug = v.slug ? toSlug(v.slug) : toSlug(v.title);
  if (!SLUG.test(slug))
    return {
      error: TO_FIX,
      fieldErrors: { slug: "Use letters, numbers and dashes, e.g. site-work" },
    };

  const before = id
    ? await prisma.galleryAlbum.findUnique({
        where: { id },
        select: { status: true, photos: true, updatedAt: true },
      })
    : null;
  if (id && !before) return { error: "This album no longer exists." };
  const changed = before && changedSince(v.updatedAt, before.updatedAt);
  if (changed) return { error: changed };

  const status = nextStatus(v.intent, before?.status);
  const missing = blockers(mustHave(photos));
  if (status === "PUBLISHED" && Object.keys(missing).length)
    return {
      error: "Add the missing parts before publishing.",
      fieldErrors: missing,
    };

  const taken = await prisma.galleryAlbum.findFirst({
    where: { slug, ...(id ? { NOT: { id } } : {}) },
    select: { id: true },
  });
  if (taken)
    return {
      error: TO_FIX,
      fieldErrors: { slug: "Another album already uses this web address" },
    };

  const data = {
    slug,
    title: v.title,
    summary: v.summary,
    photos,
    status,
    updatedById: staff.id,
  };

  let saved: { id: string; updatedAt: Date };
  if (id) {
    saved = await prisma.galleryAlbum.update({
      where: { id },
      data,
      select: { id: true, updatedAt: true },
    });
  } else {
    // New albums go to the end
    const last = await prisma.galleryAlbum.aggregate({
      _max: { sortOrder: true },
    });
    saved = await prisma.galleryAlbum.create({
      data: {
        ...data,
        sortOrder: (last._max.sortOrder ?? 0) + 1,
        createdById: staff.id,
      },
      select: { id: true, updatedAt: true },
    });
  }

  // Photos taken out of the album are deleted
  if (before) {
    const now = new Set(photos.map((p) => p.url));
    await releaseContentImages(
      "gallery",
      sanitizePhotos(before.photos)
        .map((p) => p.url)
        .filter((u) => !now.has(u)),
    );
  }

  refreshGallery();

  if (!id) redirect(`/admin/gallery/${saved.id}?created=1`);
  return {
    ok: true,
    saved: savedKindOf(v.intent, status),
    slug,
    updatedAt: saved.updatedAt.toISOString(),
  };
}

/** Puts an album on the website or takes it off, from the list. */
export async function showAlbum(
  id: string,
  on: boolean,
): Promise<{ error?: string }> {
  const staff = await requireStaff();
  const a = await prisma.galleryAlbum.findUnique({
    where: { id },
    select: { photos: true },
  });
  if (!a) return { error: "This album no longer exists." };
  const [first] = Object.values(blockers(mustHave(sanitizePhotos(a.photos))));
  if (on && first) return { error: `${first}.` };
  await prisma.galleryAlbum.update({
    where: { id },
    data: { status: on ? "PUBLISHED" : "DRAFT", updatedById: staff.id },
  });
  refreshGallery();
  return {};
}

/** Deletes one. Goes back to the list, unless it was deleted from there (`stay`). */
export async function deleteAlbum(
  id: string,
  stay = false,
): Promise<{ error?: string }> {
  await requireAdmin();
  const a = await prisma.galleryAlbum.findUnique({
    where: { id },
    select: { photos: true },
  });
  if (!a) return { error: "This album no longer exists." };
  await prisma.galleryAlbum.delete({ where: { id } });
  await releaseContentImages(
    "gallery",
    sanitizePhotos(a.photos).map((p) => p.url),
  );
  refreshGallery();
  if (stay) return {};
  redirect("/admin/gallery?deleted=1");
}
