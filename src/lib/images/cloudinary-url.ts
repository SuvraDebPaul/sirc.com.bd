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

/**
 * A photo's link as a browser needs it. Links copied from makers' sites may hold "&amp;" for
 * "&", or signs like "™": those are written as %-codes, because a preloaded photo's link
 * travels in a page header, which only takes plain characters.
 */
export const webUrl = (url: string) =>
  url
    .replaceAll("&amp;", "&")
    .replace(/[^\x20-\x7e]+/g, (signs) => encodeURIComponent(signs));

/** next/image loader: inserts f_auto,q_auto and the requested width into the URL. */
export const cloudinaryLoader: ImageLoader = ({ src, width, quality }) => {
  const i = src.indexOf(UPLOAD) + UPLOAD.length;
  const t = `f_auto,q_${quality ?? "auto"},c_limit,w_${width}`;
  return `${src.slice(0, i)}${t}/${src.slice(i)}`;
};

/** A photo no wider than this. Other URLs pass through. */
export const photoUrl = (src: string, width: number) =>
  isCloudinaryUrl(src)
    ? cloudinaryLoader({ src, width, quality: undefined })
    : src;

/** A cropped copy at twice the shown size, for small fixed-size thumbnails. Other URLs pass through. */
export const thumbUrl = (src: string, width: number, height: number) => {
  if (!isCloudinaryUrl(src)) return src;
  const i = src.indexOf(UPLOAD) + UPLOAD.length;
  return `${src.slice(0, i)}c_fill,w_${width * 2},h_${height * 2},f_auto,q_auto/${src.slice(i)}`;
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

/** A square, face-centred profile picture. Other URLs pass through. */
export const avatarUrl = (src: string, size = 96) => {
  if (!isCloudinaryUrl(src)) return src;
  const i = src.indexOf(UPLOAD) + UPLOAD.length;
  return `${src.slice(0, i)}c_fill,g_face,w_${size * 2},h_${size * 2},f_auto,q_auto/${src.slice(i)}`;
};

/**
 * A signature for print: blank margins trimmed, as a PNG (the PDF renderer takes PNG/JPEG
 * only, and PNG keeps a transparent background). Other URLs pass through.
 */
export const signatureImageUrl = (src: string) => {
  if (!isCloudinaryUrl(src)) return src;
  const i = src.indexOf(UPLOAD) + UPLOAD.length;
  return `${src.slice(0, i)}e_trim:10/c_limit,h_200,w_600/f_png/${src.slice(i)}`.replace(
    /\.(webp|avif|jpe?g|gif)(\?.*)?$/i,
    ".png",
  );
};

/**
 * A full-page letterhead, padded to A4 on white, as a JPEG (the PDF renderer takes PNG/JPEG
 * only). `width` 1654 is A4 at 200 dpi, sharp enough for print. Other URLs pass through.
 */
export const letterheadImageUrl = (src: string, width = 1654) => {
  if (!isCloudinaryUrl(src)) return src;
  const i = src.indexOf(UPLOAD) + UPLOAD.length;
  const height = Math.round(width * Math.SQRT2);
  return `${src.slice(0, i)}c_pad,b_white,w_${width},h_${height},f_jpg,q_85/${src.slice(i)}`.replace(
    /\.(webp|avif|png|gif)(\?.*)?$/i,
    ".jpg",
  );
};
