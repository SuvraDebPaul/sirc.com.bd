// src/lib/admin/gallery-actions.ts
// Write, publish, unpublish and delete gallery albums (reordering:
// content-order-actions.ts). Staff can do everything except delete an album, which is for
// admins only; staff may remove photos. Photos taken out of an album are deleted from
// Cloudinary once no album uses them.
"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { toSlug } from "@/config/site";
import { releaseContentImages } from "@/lib/admin/content-images";
import {
  fieldErrorsOf,
  intentField,
  nextStatus,
  SLUG,
  savedKindOf,
} from "@/lib/admin/content-schema";
import { requireAdmin, requireStaff } from "@/lib/auth/session";
import { sanitizePhotos } from "@/lib/content/gallery";
import {
  createUploadTicket,
  folderPart,
  UPLOAD_FOLDERS,
  type UploadTicket,
} from "@/lib/images/cloudinary";
import { prisma } from "@/lib/prisma";

export type AlbumFormState = {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  saved?: "draft" | "published" | "unpublished" | "updated";
  savedAt?: string;
  /** The web address as stored, so the form shows exactly what was saved. */
  slug?: string;
};

/** Keep in step with the photo field in gallery-form.tsx. */
const MAX_ALBUM_PHOTOS = 60;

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
    .max(240, "Keep the description under 240 characters")
    .default(""),
  photos: z.string().max(100_000).default("[]"),
  intent: intentField,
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
  _prev: AlbumFormState,
  formData: FormData,
): Promise<AlbumFormState> {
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
    raw = JSON.parse(v.photos || "[]");
  } catch {
    return { error: "The photo list couldn't be read. Please try again." };
  }
  // Drop repeats; keep the order chosen in the form
  const seen = new Set<string>();
  const photos = sanitizePhotos(raw, MAX_ALBUM_PHOTOS).filter(
    (p) => !seen.has(p.url) && Boolean(seen.add(p.url)),
  );

  const slug = v.slug ? toSlug(v.slug) : toSlug(v.title);
  if (!SLUG.test(slug))
    return {
      fieldErrors: { slug: "Use letters, numbers and dashes, e.g. site-work" },
    };

  const before = id
    ? await prisma.galleryAlbum.findUnique({
        where: { id },
        select: { status: true, photos: true },
      })
    : null;
  if (id && !before) return { error: "This album no longer exists." };

  const status = nextStatus(v.intent, before?.status);
  if (status === "PUBLISHED" && photos.length === 0)
    return {
      error: "Add the missing parts before publishing.",
      fieldErrors: { photos: "Add at least one photo" },
    };

  const taken = await prisma.galleryAlbum.findFirst({
    where: { slug, ...(id ? { NOT: { id } } : {}) },
    select: { id: true },
  });
  if (taken)
    return {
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

  let savedId = id;
  if (id) {
    await prisma.galleryAlbum.update({ where: { id }, data });
  } else {
    // New albums go to the end
    const last = await prisma.galleryAlbum.aggregate({
      _max: { sortOrder: true },
    });
    const created = await prisma.galleryAlbum.create({
      data: {
        ...data,
        sortOrder: (last._max.sortOrder ?? 0) + 1,
        createdById: staff.id,
      },
      select: { id: true },
    });
    savedId = created.id;
  }

  // Photos taken out of the album are deleted
  if (before) {
    const now = new Set(photos.map((p) => p.url));
    await releaseContentImages(
      "gallery",
      sanitizePhotos(before.photos, MAX_ALBUM_PHOTOS)
        .map((p) => p.url)
        .filter((u) => !now.has(u)),
    );
  }

  refreshGallery();

  if (!id) redirect(`/admin/gallery/${savedId}?created=1`);
  return {
    ok: true,
    saved: savedKindOf(v.intent, status),
    savedAt: new Date().toISOString(),
    slug,
  };
}

export async function deleteAlbum(id: string): Promise<{ error?: string }> {
  await requireAdmin();
  const a = await prisma.galleryAlbum.findUnique({
    where: { id },
    select: { photos: true },
  });
  if (!a) return { error: "This album no longer exists." };
  await prisma.galleryAlbum.delete({ where: { id } });
  await releaseContentImages(
    "gallery",
    sanitizePhotos(a.photos, MAX_ALBUM_PHOTOS).map((p) => p.url),
  );
  refreshGallery();
  redirect("/admin/gallery?deleted=1");
}
