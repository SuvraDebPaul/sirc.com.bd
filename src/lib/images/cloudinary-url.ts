// src/lib/images/cloudinary-url.ts
// Shared (client + server): recognise Cloudinary URLs and ask Cloudinary for the right size.
// Cloudinary resizes and converts (WebP/AVIF) on its free plan, so these images don't use
// Vercel's image-optimisation quota.
import type { ImageLoader } from "next/image";

const UPLOAD = "/image/upload/";

export const isCloudinaryUrl = (src: string | null | undefined) =>
  Boolean(
    src?.startsWith("https://res.cloudinary.com/") && src.includes(UPLOAD),
  );

/** next/image loader: inserts f_auto,q_auto and the requested width into the URL. */
export const cloudinaryLoader: ImageLoader = ({ src, width, quality }) => {
  const i = src.indexOf(UPLOAD) + UPLOAD.length;
  const t = `f_auto,q_${quality ?? "auto"},c_limit,w_${width}`;
  return `${src.slice(0, i)}${t}/${src.slice(i)}`;
};

/**
 * A link-preview copy (WhatsApp, Facebook, LinkedIn, X): 1200×630 JPEG with the photo
 * centred on white. JPEG because not every app shows WebP previews. Other URLs pass through.
 */
export const shareImageUrl = (src: string) => {
  if (!isCloudinaryUrl(src)) return src;
  const i = src.indexOf(UPLOAD) + UPLOAD.length;
  return `${src.slice(0, i)}c_pad,b_white,w_1200,h_630,f_jpg,q_auto/${src.slice(i)}`;
};
