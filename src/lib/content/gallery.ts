// src/lib/content/gallery.ts
// Published photo albums for /gallery and the Resources menu. Written in the back office
// (/admin/gallery); cached until one is saved.
import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import { type GalleryPhoto, sanitizePhotos } from "./photos";

export type GalleryAlbum = {
  slug: string;
  title: string;
  summary: string;
  photos: GalleryPhoto[];
};

export const albumHref = (slug: string) => `/gallery#${slug}`;

/** Published albums that have photos, in display order. */
export async function getPublishedAlbums(): Promise<GalleryAlbum[]> {
  "use cache: remote";
  cacheLife("max");
  cacheTag("gallery");

  const rows = await prisma.galleryAlbum.findMany({
    where: { status: "PUBLISHED" },
    orderBy: [{ sortOrder: "asc" }, { title: "asc" }],
    select: { slug: true, title: true, summary: true, photos: true },
  });
  return rows
    .map((r) => ({ ...r, photos: sanitizePhotos(r.photos) }))
    .filter((r) => r.photos.length);
}
