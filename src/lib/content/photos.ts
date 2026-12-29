// src/lib/content/photos.ts
// A list of photos with captions: a gallery album, or a gallery in an article.
import { MAX_ALBUM_PHOTOS } from "@/config/gallery";
import { isImageSrc } from "./safe-urls";

export type GalleryPhoto = { url: string; caption: string };

/** Stored photos → clean list (only secure links; captions trimmed). */
export function sanitizePhotos(
  raw: unknown,
  max = MAX_ALBUM_PHOTOS,
): GalleryPhoto[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .flatMap((p) => {
      const url = String((p as GalleryPhoto)?.url ?? "").trim();
      if (!isImageSrc(url)) return [];
      const caption = String((p as GalleryPhoto)?.caption ?? "")
        .trim()
        .replace(/\s+/g, " ")
        .slice(0, 160);
      return [{ url, caption }];
    })
    .slice(0, max);
}
