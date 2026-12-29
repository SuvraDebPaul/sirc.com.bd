// src/lib/admin/website/gallery-actions.ts
// What a save of a gallery album checks; the saving itself is in content-save.ts (reordering:
// content-order-actions.ts).
"use server";

import type { Prisma } from "@db/client";
import { z } from "zod";
import { MAX_ALBUM_PHOTOS } from "@/config/gallery";
import { type GalleryPhoto, sanitizePhotos } from "@/lib/content/gallery";
import { albumGaps } from "@/lib/content/gaps";
import {
  contentTicket,
  deleteContent,
  discardContentImages,
  saveContent,
  showContent,
  stop,
} from "./content-save";
import { type ContentFormState, intentField } from "./content-schema";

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

export async function saveAlbum(
  _prev: ContentFormState,
  formData: FormData,
): Promise<ContentFormState> {
  return saveContent("gallery", formData, {
    schema,
    titleOf: (v) => v.title,
    example: "site-work",
    data: async (v) => {
      let raw: unknown;
      try {
        raw = JSON.parse(v.photos || "[]");
      } catch {
        stop("The photo list couldn't be read. Please try again.");
      }
      // Drop repeats; keep the order chosen in the form
      const seen = new Set<string>();
      const photos = sanitizePhotos(raw).filter(
        (p) => !seen.has(p.url) && Boolean(seen.add(p.url)),
      );
      return {
        data: {
          title: v.title,
          summary: v.summary,
          photos,
        } satisfies Prisma.GalleryAlbumUncheckedUpdateInput,
        missing: mustHave(photos),
      };
    },
  });
}

/** Signed ticket for uploading a photo of an album. */
export async function getAlbumImageTicket(slug: string) {
  return contentTicket("gallery", slug);
}

/** Uploaded in the editor but never saved (e.g. the photo was removed again). */
export async function discardAlbumImages(urls: string[]) {
  await discardContentImages("gallery", urls, MAX_ALBUM_PHOTOS);
}

/** Puts an album on the website or takes it off, from the list. */
export async function showAlbum(id: string, on: boolean) {
  return showContent("gallery", id, on, ["photos"], (row) =>
    mustHave(sanitizePhotos(row.photos)),
  );
}

/** Deletes one. Goes back to the list, unless it was deleted from there (`stay`). */
export async function deleteAlbum(id: string, stay = false) {
  return deleteContent("gallery", id, stay);
}
