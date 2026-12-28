// src/lib/content/gallery.ts
// Published photo albums for /gallery and the Resources menu. Written in the back office
// (/admin/gallery); cached until one is saved.
import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { MAX_ALBUM_PHOTOS } from "@/config/gallery";
import { prisma } from "@/lib/prisma";

export type GalleryPhoto = { url: string; caption: string };
export type GalleryAlbum = {
  slug: string;
  title: string;
  summary: string;
  photos: GalleryPhoto[];
};

export const albumHref = (slug: string) => `/gallery#${slug}`;

/** Stored photos → clean list (only secure links; captions trimmed). */
export function sanitizePhotos(raw: unknown): GalleryPhoto[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .flatMap((p) => {
      const url = String((p as GalleryPhoto)?.url ?? "").trim();
      if (!/^https:\/\/\S+$/.test(url) || url.length > 500) return [];
      const caption = String((p as GalleryPhoto)?.caption ?? "")
        .trim()
        .replace(/\s+/g, " ")
        .slice(0, 160);
      return [{ url, caption }];
    })
    .slice(0, MAX_ALBUM_PHOTOS);
}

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
