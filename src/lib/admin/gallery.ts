// src/lib/admin/gallery.ts
// Back-office reads for gallery albums (/admin/gallery).
import "server-only";
import { io } from "next/cache";
import { requireStaff } from "@/lib/auth/session";
import { type GalleryPhoto, sanitizePhotos } from "@/lib/content/gallery";
import { prisma } from "@/lib/prisma";
import type { ContentStatus } from "../../../generated/prisma/client";

export async function listAlbums({
  status,
  q,
}: {
  status?: ContentStatus;
  q?: string;
}) {
  await requireStaff();
  await io();
  const search = q?.trim();
  const where = {
    ...(status ? { status } : {}),
    ...(search
      ? {
          OR: [
            { title: { contains: search, mode: "insensitive" as const } },
            { summary: { contains: search, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };
  const [rows, counts] = await Promise.all([
    prisma.galleryAlbum.findMany({
      where,
      orderBy: [{ sortOrder: "asc" }, { title: "asc" }],
      select: {
        id: true,
        slug: true,
        title: true,
        status: true,
        photos: true,
        updatedAt: true,
      },
    }),
    prisma.galleryAlbum.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  return {
    rows: rows.map(({ photos, ...r }) => ({
      ...r,
      photoCount: sanitizePhotos(photos).length,
    })),
    counts: Object.fromEntries(
      counts.map((c) => [c.status, c._count._all]),
    ) as Partial<Record<ContentStatus, number>>,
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
