// src/lib/images/cloudinary.ts
// Cloudinary image storage, server side. Uses the REST API directly (no SDK):
// the browser uploads straight to Cloudinary with a short-lived signature we create here,
// so large photos never pass through a Vercel function.
//
// Needs in .env:  CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET
import "server-only";
import { createHash } from "node:crypto";

export const UPLOAD_FOLDERS = {
  products: "sirc/products",
  hero: "sirc/hero",
} as const;

/** Formats Cloudinary will accept for uploads (signed, so the browser can't change it). */
const ALLOWED_FORMATS = "jpg,jpeg,png,webp,avif";

function config() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  return cloudName && apiKey && apiSecret
    ? { cloudName, apiKey, apiSecret }
    : null;
}

export const cloudinaryConfigured = () => config() !== null;

/** Cloudinary's signature: SHA-1 of the sorted params plus the API secret. */
function sign(params: Record<string, string | number>, secret: string) {
  const payload = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");
  return createHash("sha1")
    .update(payload + secret)
    .digest("hex");
}

export type UploadTicket = {
  url: string;
  fields: Record<string, string>;
};

/** Everything the browser needs to upload one file into `folder`. Valid for 1 hour. */
export function createUploadTicket(folder: string): UploadTicket | null {
  const c = config();
  if (!c) return null;
  const params = {
    allowed_formats: ALLOWED_FORMATS,
    folder,
    timestamp: Math.floor(Date.now() / 1000),
  };
  return {
    url: `https://api.cloudinary.com/v1_1/${c.cloudName}/image/upload`,
    fields: {
      ...Object.fromEntries(
        Object.entries(params).map(([k, v]) => [k, String(v)]),
      ),
      api_key: c.apiKey,
      signature: sign(params, c.apiSecret),
    },
  };
}

/** True if `url` is an image in our own Cloudinary account (not any other site). */
export function isOwnCloudinaryUrl(url: string) {
  const c = config();
  return Boolean(
    c &&
      url.startsWith(`https://res.cloudinary.com/${c.cloudName}/image/upload/`),
  );
}

/**
 * The public id inside one of our own upload URLs, or null for any other link:
 * ".../image/upload/v1712345/sirc/hero/abc.webp" -> "sirc/hero/abc".
 */
export function publicIdFromUrl(url: string, folder: string) {
  if (!isOwnCloudinaryUrl(url)) return null;
  const path = url.split("/image/upload/")[1]?.replace(/^v\d+\//, "") ?? "";
  if (!path.startsWith(`${folder}/`)) return null;
  return path.replace(/\.[a-z0-9]+$/i, "");
}

/** Deletes a file. Failure is logged, not thrown: the database row is already gone. */
export async function destroyImage(publicId: string) {
  const c = config();
  if (!c) return false;
  const params = {
    public_id: publicId,
    timestamp: Math.floor(Date.now() / 1000),
  };
  const body = new URLSearchParams({
    ...Object.fromEntries(
      Object.entries(params).map(([k, v]) => [k, String(v)]),
    ),
    api_key: c.apiKey,
    signature: sign(params, c.apiSecret),
  });
  try {
    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${c.cloudName}/image/destroy`,
      { method: "POST", body },
    );
    const json = (await res.json()) as { result?: string };
    return json.result === "ok" || json.result === "not found";
  } catch (e) {
    console.error("Cloudinary delete failed", publicId, e);
    return false;
  }
}
