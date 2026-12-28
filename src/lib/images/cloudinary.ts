// src/lib/images/cloudinary.ts
// Cloudinary image storage, server side. Uses the REST API directly (no SDK):
// the browser uploads straight to Cloudinary with a short-lived signature we create here,
// so large photos never pass through a Vercel function.
//
// Needs in .env:  CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET
//
// Everything lives under one "sirc" folder (the account uses Cloudinary's dynamic folders,
// so each file gets both an asset_folder and a matching public_id; the URL shows the path):
//
//   sirc/
//     products/{brand}/{product}/{product}-{id}   product photos, one folder per product
//     hero/{product}-{id}                         home-page slider images
//     blog/{post}/...                             article photos and covers
//     solutions/{solution}/...                    solution area photos
//     services/{service}/...                      core service photos
//     industries/{industry}/...                   industry page photos
//     brands/{brand}-{id}                         brand logos
//     purchase-orders/po-{id}                     customers' POs (private files)
//     supplier-bills/bill-{id}                    suppliers' bills (private files)
//     expense-receipts/receipt-{id}               expense receipts (private files)
//     backups/{live|local}/sirc-backup-{time}     copies of the database (private files)
//     site/...                                    logo, gallery, page banners (planned)
//
// Folders are named from slugs when the file is uploaded; renaming a product later
// doesn't move its existing photos.
import "server-only";
import { createHash, randomBytes } from "node:crypto";

export const IMAGE_ROOT = "sirc";

export const UPLOAD_FOLDERS = {
  products: `${IMAGE_ROOT}/products`,
  hero: `${IMAGE_ROOT}/hero`,
  blog: `${IMAGE_ROOT}/blog`,
  solutions: `${IMAGE_ROOT}/solutions`,
  services: `${IMAGE_ROOT}/services`,
  industries: `${IMAGE_ROOT}/industries`,
  activities: `${IMAGE_ROOT}/activities`,
  gallery: `${IMAGE_ROOT}/gallery`,
  brands: `${IMAGE_ROOT}/brands`,
  site: `${IMAGE_ROOT}/site`,
  /** Staff profile pictures and signatures. */
  staff: `${IMAGE_ROOT}/staff`,
  /** Customers' purchase orders. Private: use createPrivateTicket. */
  purchaseOrders: `${IMAGE_ROOT}/purchase-orders`,
  /** Suppliers' bills and expense receipts. Private too. */
  supplierBills: `${IMAGE_ROOT}/supplier-bills`,
  expenseReceipts: `${IMAGE_ROOT}/expense-receipts`,
  /** Copies of the database. Private: use putPrivateData. */
  backups: `${IMAGE_ROOT}/backups`,
} as const;

/** Formats Cloudinary will accept for uploads (signed, so the browser can't change it). */
const ALLOWED_FORMATS = "jpg,jpeg,png,webp,avif";

/**
 * Applied as the file arrives: anything larger is scaled down to fit 2400 × 2400, which
 * is plenty for zoom on a 4K screen and keeps the free plan's storage in check.
 */
const INCOMING_LIMIT = "c_limit,w_2400,h_2400";

/** One path segment: lower-case letters, numbers and dashes. */
export function folderPart(
  value: string | null | undefined,
  fallback = "untitled",
) {
  const part = (value ?? "")
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
  return part || fallback;
}

/** sirc/products/{brand}/{product} */
export const productFolder = (brandSlug: string | null, productSlug: string) =>
  `${UPLOAD_FOLDERS.products}/${folderPart(brandSlug, "other-brands")}/${folderPart(productSlug)}`;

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

/**
 * Everything the browser needs to upload one file. Valid for 1 hour.
 * The file is stored as "{folder}/{name}-{8 random characters}", e.g.
 * sirc/products/fluke/fluke-ti480-pro/fluke-ti480-pro-3f9a1c2e.
 */
export function createUploadTicket(options: {
  folder: string;
  name: string;
  /** Extra tags for finding files in the Media Library ("sirc" is always added). */
  tags?: string[];
}): UploadTicket | null {
  const c = config();
  if (!c) return null;
  const { folder } = options;
  const params = {
    allowed_formats: ALLOWED_FORMATS,
    asset_folder: folder,
    public_id: `${folder}/${folderPart(options.name)}-${randomBytes(4).toString("hex")}`,
    overwrite: "false",
    tags: [IMAGE_ROOT, ...(options.tags ?? [])]
      .map((t) => folderPart(t))
      .join(","),
    transformation: INCOMING_LIMIT,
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

/* -------------------------------------------------------- private files */

/** Business papers (PDF or photo): kept at full size, never on a public link. */
const PRIVATE_FORMATS = "pdf,jpg,jpeg,png,webp";
/** Cloudinary's "authenticated" files refuse any link without a fresh signature. */
const PRIVATE = "authenticated";

/** Like createUploadTicket, for a file only staff may open. Valid for 1 hour. */
export function createPrivateTicket(options: {
  folder: "purchaseOrders" | "supplierBills" | "expenseReceipts";
  name: string;
}): UploadTicket | null {
  const c = config();
  if (!c) return null;
  const folder = UPLOAD_FOLDERS[options.folder];
  const params = {
    allowed_formats: PRIVATE_FORMATS,
    asset_folder: folder,
    public_id: `${folder}/${folderPart(options.name)}-${randomBytes(12).toString("hex")}`,
    overwrite: "false",
    timestamp: Math.floor(Date.now() / 1000),
    type: PRIVATE,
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

/** A one-minute link to a private file, for the server to fetch. Don't send it to browsers. */
export function privateFileUrl(publicId: string, format: string) {
  const c = config();
  if (!c) return null;
  const now = Math.floor(Date.now() / 1000);
  const params = {
    expires_at: now + 60,
    format,
    public_id: publicId,
    timestamp: now,
    type: PRIVATE,
  };
  const query = new URLSearchParams({
    ...Object.fromEntries(
      Object.entries(params).map(([k, v]) => [k, String(v)]),
    ),
    api_key: c.apiKey,
    signature: sign(params, c.apiSecret),
  });
  return `https://api.cloudinary.com/v1_1/${c.cloudName}/image/download?${query}`;
}

export const destroyPrivateFile = (publicId: string) =>
  destroyImage(publicId, PRIVATE);

/* -------------------------------------------------------- private data (backups) */

/** Cloudinary's limit for one such file on the free plan. */
export const MAX_DATA_BYTES = 10_000_000;

const basicAuth = (c: { apiKey: string; apiSecret: string }) =>
  `Basic ${Buffer.from(`${c.apiKey}:${c.apiSecret}`).toString("base64")}`;

/** Stores a file that isn't an image, readable only with the API secret. Throws if it can't. */
export async function putPrivateData(publicId: string, data: Buffer) {
  const c = config();
  if (!c) throw new Error("File storage isn't set up on the server.");
  const params = {
    asset_folder: publicId.slice(0, publicId.lastIndexOf("/")),
    overwrite: "false",
    public_id: publicId,
    timestamp: Math.floor(Date.now() / 1000),
    type: PRIVATE,
  };
  const body = new FormData();
  for (const [k, v] of Object.entries(params)) body.set(k, String(v));
  body.set("api_key", c.apiKey);
  body.set("signature", sign(params, c.apiSecret));
  body.set("file", new Blob([new Uint8Array(data)]), "data");
  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${c.cloudName}/raw/upload`,
    { method: "POST", body, signal: AbortSignal.timeout(120_000) },
  );
  if (!res.ok) {
    const json = (await res.json().catch(() => null)) as {
      error?: { message?: string };
    } | null;
    throw new Error(
      `File storage refused the file (${json?.error?.message ?? res.status}).`,
    );
  }
}

/** The file's contents; throws if it can't be read. */
export async function getPrivateData(publicId: string) {
  const c = config();
  if (!c) throw new Error("File storage isn't set up on the server.");
  const now = Math.floor(Date.now() / 1000);
  const params = {
    expires_at: now + 60,
    public_id: publicId,
    timestamp: now,
    type: PRIVATE,
  };
  const query = new URLSearchParams({
    ...Object.fromEntries(
      Object.entries(params).map(([k, v]) => [k, String(v)]),
    ),
    api_key: c.apiKey,
    signature: sign(params, c.apiSecret),
  });
  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${c.cloudName}/raw/download?${query}`,
    { cache: "no-store", signal: AbortSignal.timeout(120_000) },
  );
  if (!res.ok) throw new Error(`The file couldn't be read (${res.status}).`);
  return Buffer.from(await res.arrayBuffer());
}

/** Files under a folder, newest first, straight from Cloudinary (no database needed). */
export async function listPrivateData(folder: string) {
  const c = config();
  if (!c) throw new Error("File storage isn't set up.");
  const query = new URLSearchParams({
    prefix: `${folder}/`,
    max_results: "500",
  });
  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${c.cloudName}/resources/raw/${PRIVATE}?${query}`,
    { headers: { Authorization: basicAuth(c) } },
  );
  if (!res.ok) throw new Error(`The list couldn't be read (${res.status}).`);
  const { resources } = (await res.json()) as {
    resources: { public_id: string; bytes: number; created_at: string }[];
  };
  return resources
    .map((r) => ({
      publicId: r.public_id,
      size: r.bytes,
      at: new Date(r.created_at),
    }))
    .sort((a, b) => b.at.getTime() - a.at.getTime());
}

export const destroyPrivateData = (publicId: string) =>
  destroyImage(publicId, PRIVATE, "raw");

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

/**
 * Deletes a file and clears it from Cloudinary's CDN. Failure is logged, not thrown:
 * the database row is already gone.
 */
export async function destroyImage(
  publicId: string,
  type = "upload",
  resource: "image" | "raw" = "image",
) {
  const c = config();
  if (!c) return false;
  const params = {
    invalidate: "true",
    public_id: publicId,
    timestamp: Math.floor(Date.now() / 1000),
    type,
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
      `https://api.cloudinary.com/v1_1/${c.cloudName}/${resource}/destroy`,
      { method: "POST", body },
    );
    const json = (await res.json()) as { result?: string };
    return json.result === "ok" || json.result === "not found";
  } catch (e) {
    console.error("Cloudinary delete failed", publicId, e);
    return false;
  }
}

/**
 * After a product's last uploaded photo is deleted: removes its now-empty folder, then the
 * brand folder if that is empty too. Cloudinary refuses to delete a folder that still has
 * files, so this can never remove photos. Best effort; errors are ignored.
 */
export async function removeEmptyProductFolders(publicId: string) {
  const c = config();
  if (!c || !publicId.startsWith(`${UPLOAD_FOLDERS.products}/`)) return;
  const auth = basicAuth(c);
  const product = publicId.slice(0, publicId.lastIndexOf("/"));
  const brand = product.slice(0, product.lastIndexOf("/"));
  for (const folder of [product, brand]) {
    // Never above sirc/products/{brand}
    if (folder.split("/").length < 3) return;
    try {
      const res = await fetch(
        `https://api.cloudinary.com/v1_1/${c.cloudName}/folders/${folder.split("/").map(encodeURIComponent).join("/")}`,
        { method: "DELETE", headers: { Authorization: auth } },
      );
      if (!res.ok) return; // not empty (or already gone): stop here
    } catch {
      return;
    }
  }
}

/** Removes sirc/blog/{post} (or sirc/solutions/{slug}) once its last file is gone. */
export async function removeEmptyContentFolder(publicId: string) {
  const c = config();
  const folder = publicId.slice(0, publicId.lastIndexOf("/"));
  const inContent = [
    UPLOAD_FOLDERS.blog,
    UPLOAD_FOLDERS.solutions,
    UPLOAD_FOLDERS.services,
    UPLOAD_FOLDERS.industries,
    UPLOAD_FOLDERS.activities,
    UPLOAD_FOLDERS.gallery,
  ].some((base) => folder.startsWith(`${base}/`));
  if (!c || !inContent || folder.split("/").length < 3) return;
  const auth = basicAuth(c);
  try {
    // Fails harmlessly while other files are still in it
    await fetch(
      `https://api.cloudinary.com/v1_1/${c.cloudName}/folders/${folder.split("/").map(encodeURIComponent).join("/")}`,
      { method: "DELETE", headers: { Authorization: auth } },
    );
  } catch {
    // best effort
  }
}

/**
 * Deletes many files at once (100 per request) and clears them from the CDN, then tidies
 * away product folders left empty. Used when a whole category or brand is deleted.
 * Best effort: failures are logged, not thrown.
 */
export async function destroyImages(publicIds: string[]) {
  const c = config();
  if (!c || !publicIds.length) return;
  const auth = basicAuth(c);
  for (let i = 0; i < publicIds.length; i += 100) {
    const query = new URLSearchParams({ invalidate: "true" });
    for (const id of publicIds.slice(i, i + 100))
      query.append("public_ids[]", id);
    try {
      await fetch(
        `https://api.cloudinary.com/v1_1/${c.cloudName}/resources/image/upload?${query}`,
        { method: "DELETE", headers: { Authorization: auth } },
      );
    } catch (e) {
      console.error("Cloudinary bulk delete failed", e);
    }
  }
  // One clean-up per product folder
  const folders = new Map<string, string>();
  for (const id of publicIds) folders.set(id.slice(0, id.lastIndexOf("/")), id);
  for (const id of folders.values()) await removeEmptyProductFolders(id);
}
