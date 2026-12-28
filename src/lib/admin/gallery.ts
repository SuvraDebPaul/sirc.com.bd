// src/lib/admin/gallery.ts
// Back-office reads for gallery albums (/admin/gallery).
import "server-only";
import { io } from "next/cache";
import { requireStaff } from "@/lib/auth/session";
import { type GalleryPhoto, sanitizePhotos } from "@/lib/content/gallery";
import { albumGaps } from "@/lib/content/gaps";
import { prisma } from "@/lib/prisma";
import type { ContentStatus } from "../../../generated/prisma/client";

/** Every album in the order of the website, with what each still lacks. */
export async function listAlbums() {
  const me = await requireStaff();
  await io();
  const albums = await prisma.galleryAlbum.findMany({
    orderBy: [{ sortOrder: "asc" }, { title: "asc" }],
  });
  return {
    me,
    rows: albums.map((a) => {
      const photos = sanitizePhotos(a.photos);
      return {
        id: a.id,
        slug: a.slug,
        title: a.title,
        summary: a.summary,
        status: a.status,
        photos,
        gaps: albumGaps({
          summary: a.summary,
          photos: photos.length,
          captions: photos.filter((p) => p.caption).length,
        }),
      };
    }),
  };
}

export type AlbumForEdit = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  photos: GalleryPhoto[];
  status: ContentStatus;
  updatedAt: Date;
};

export async function getAlbumForEdit(
  id: string,
): Promise<AlbumForEdit | null> {
  await requireStaff();
  await io();
  const a = await prisma.galleryAlbum.findUnique({ where: { id } });
  if (!a) return null;
  return {
    id: a.id,
    slug: a.slug,
    title: a.title,
    summary: a.summary,
    photos: sanitizePhotos(a.photos),
    status: a.status,
    updatedAt: a.updatedAt,
  };
}
