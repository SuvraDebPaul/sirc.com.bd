// src/lib/admin/content-images.ts
// Photos uploaded into back-office content (articles, solutions, services, industries,
// activities, gallery albums) live in their own Cloudinary folder. Once no row of that kind
// uses a photo any more (as its cover, in its rich text or in its photo list), the file is
// deleted, and its folder too if empty.
import "server-only";
import {
  destroyImage,
  publicIdFromUrl,
  removeEmptyContentFolder,
  UPLOAD_FOLDERS,
} from "@/lib/images/cloudinary";
import { prisma } from "@/lib/prisma";

/**
 * Table, the JSON column photos can appear in (rich text or a photo list), whether the
 * table has a cover photo, and the upload folder, for each kind. Fixed, never user input.
 */
const KINDS = {
  posts: {
    table: "posts",
    text: "body",
    cover: true,
    folder: UPLOAD_FOLDERS.blog,
  },
  solutions: {
    table: "solutions",
    text: "intro",
    cover: true,
    folder: UPLOAD_FOLDERS.solutions,
  },
  services: {
    table: "services",
    text: "overview",
    cover: true,
    folder: UPLOAD_FOLDERS.services,
  },
  industries: {
    table: "industries",
    text: "intro",
    cover: true,
    folder: UPLOAD_FOLDERS.industries,
  },
  activities: {
    table: "field_activities",
    text: "body",
    cover: true,
    folder: UPLOAD_FOLDERS.activities,
  },
  gallery: {
    table: "gallery_albums",
    text: "photos",
    cover: false,
    folder: UPLOAD_FOLDERS.gallery,
  },
} as const;

export type ContentKind = keyof typeof KINDS;

/** The Cloudinary folder a kind's photos go in. */
export const contentFolder = (kind: ContentKind) => KINDS[kind].folder;

/** Deletes our own photos of this kind that no row uses any more. Other links are left alone. */
export async function releaseContentImages(kind: ContentKind, urls: string[]) {
  const { table, text, cover, folder } = KINDS[kind];
  // The URL is matched as the cover, or anywhere in the JSON column
  const sql = cover
    ? `SELECT count(*) AS n FROM "${table}" WHERE "coverImage" = $1 OR "${text}"::text LIKE $2`
    : `SELECT count(*) AS n FROM "${table}" WHERE "${text}"::text LIKE $1`;
  for (const url of new Set(urls)) {
    const publicId = publicIdFromUrl(url, folder);
    if (!publicId) continue;
    const like = `%${url}%`;
    const [{ n }] = await prisma.$queryRawUnsafe<{ n: bigint }[]>(
      sql,
      ...(cover ? [url, like] : [like]),
    );
    if (Number(n) === 0) {
      await destroyImage(publicId);
      await removeEmptyContentFolder(publicId);
    }
  }
}
