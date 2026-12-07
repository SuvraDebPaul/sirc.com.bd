// src/lib/admin/post-actions.ts
// Write, publish, unpublish and delete articles.
// Staff can write, publish and unpublish. Only admins delete. Photos uploaded into a post
// are deleted from Cloudinary once no post uses them any more.
"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { toSlug } from "@/config/site";
import { requireAdmin, requireStaff } from "@/lib/auth/session";
import {
  imagesOf,
  isEmptyDoc,
  readMinutesOf,
  sanitizeDoc,
} from "@/lib/content/rich-text";
import {
  createUploadTicket,
  destroyImage,
  folderPart,
  publicIdFromUrl,
  removeEmptyContentFolder,
  UPLOAD_FOLDERS,
  type UploadTicket,
} from "@/lib/images/cloudinary";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "../../../generated/prisma/client";

export type PostFormState = {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  /** What the last save did, for the confirmation line. */
  saved?: "draft" | "published" | "unpublished" | "updated";
  savedAt?: string;
};

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const schema = z.object({
  id: z.string().optional(),
  title: z
    .string()
    .trim()
    .min(5, "Give the article a title")
    .max(160, "Keep the title under 160 characters"),
  slug: z.string().trim().toLowerCase().max(100).optional(),
  excerpt: z.string().trim().max(300, "Keep the summary under 300 characters"),
  category: z
    .string()
    .trim()
    .min(2, "Enter a category, e.g. Calibration")
    .max(40, "Keep it under 40 characters"),
  author: z
    .string()
    .trim()
    .min(2, "Enter the author")
    .max(80, "Keep it under 80 characters"),
  tags: z
    .string()
    .max(400)
    .transform((v) =>
      [
        ...new Set(
          v
            .split(",")
            .map((t) => t.trim().replace(/\s+/g, " "))
            .filter(Boolean),
        ),
      ].slice(0, 12),
    )
    .refine(
      (tags) => tags.every((t) => t.length <= 30),
      "Keep each tag under 30 characters",
    ),
  coverImage: z
    .string()
    .trim()
    .max(500)
    .refine(
      (v) => !v || /^https:\/\/\S+$/.test(v),
      "Use a secure link starting with https://",
    ),
  publishedAt: z
    .string()
    .trim()
    .refine((v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v), "Pick a date"),
  body: z.string().max(500_000, "The article is too long to save"),
  intent: z.enum(["save", "publish", "unpublish"]).default("save"),
});

/** The folder a post's photos go in: sirc/blog/{post}. */
const postFolder = (slug: string) =>
  `${UPLOAD_FOLDERS.blog}/${folderPart(slug, "draft")}`;

/** Signed ticket for uploading a cover or an in-article photo. */
export async function getPostImageTicket(
  slug: string,
): Promise<UploadTicket | { error: string }> {
  await requireStaff();
  const name = folderPart(toSlug(slug), "draft");
  return (
    createUploadTicket({
      folder: postFolder(name),
      name,
      tags: ["blog"],
    }) ?? {
      error:
        "Uploads aren't set up yet. Add the Cloudinary keys to the environment.",
    }
  );
}

/** Deletes our own blog photos that no other post (cover or text) uses. */
async function releasePostImages(urls: string[], exceptPostId?: string) {
  for (const url of new Set(urls)) {
    const publicId = publicIdFromUrl(url, UPLOAD_FOLDERS.blog);
    if (!publicId) continue;
    const [{ n }] = await prisma.$queryRaw<{ n: bigint }[]>`
      SELECT count(*) AS n FROM "posts"
      WHERE (${exceptPostId ?? ""} = '' OR "id" <> ${exceptPostId ?? ""})
        AND ("coverImage" = ${url} OR "body"::text LIKE ${`%${url}%`})`;
    if (Number(n) === 0) {
      await destroyImage(publicId);
      await removeEmptyContentFolder(publicId);
    }
  }
}

/** Uploaded in the editor but never saved into a post (e.g. the photo was removed). */
export async function discardPostImages(urls: string[]) {
  await requireStaff();
  await releasePostImages(urls.slice(0, 30));
}

function refreshBlog(slugs: string[]) {
  updateTag("posts");
  for (const s of slugs) updateTag(`post:${s}`);
  refresh();
}

export async function savePost(
  _prev: PostFormState,
  formData: FormData,
): Promise<PostFormState> {
  const staff = await requireStaff();
  const parsed = schema.safeParse(
    Object.fromEntries([...formData.entries()].map(([k, v]) => [k, String(v)])),
  );
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues)
      fieldErrors[String(issue.path[0] ?? "form")] ??= issue.message;
    return { error: "Please fix the highlighted fields.", fieldErrors };
  }
  const v = parsed.data;
  const id = v.id || undefined;

  let raw: unknown;
  try {
    raw = JSON.parse(v.body || "null");
  } catch {
    return { error: "The article text couldn't be read. Please try again." };
  }
  const body = sanitizeDoc(raw);

  const slug = v.slug ? toSlug(v.slug) : toSlug(v.title);
  if (!SLUG.test(slug))
    return {
      fieldErrors: {
        slug: "Use letters, numbers and dashes, e.g. choosing-a-multimeter",
      },
    };

  const before = id
    ? await prisma.post.findUnique({
        where: { id },
        select: {
          status: true,
          slug: true,
          publishedAt: true,
          coverImage: true,
          body: true,
        },
      })
    : null;
  if (id && !before) return { error: "This article no longer exists." };

  const status =
    v.intent === "publish"
      ? "PUBLISHED"
      : v.intent === "unpublish"
        ? "DRAFT"
        : (before?.status ?? "DRAFT");

  // A published article needs everything a reader sees
  if (status === "PUBLISHED") {
    const missing: Record<string, string> = {};
    if (v.excerpt.length < 20)
      missing.excerpt = "Write a one or two sentence summary (20+ characters)";
    if (isEmptyDoc(body)) missing.body = "Write the article before publishing";
    if (Object.keys(missing).length)
      return {
        error: "Add the missing parts before publishing.",
        fieldErrors: missing,
      };
  }

  const taken = await prisma.post.findFirst({
    where: { slug, ...(id ? { NOT: { id } } : {}) },
    select: { id: true },
  });
  if (taken)
    return {
      fieldErrors: { slug: "Another article already uses this web address" },
    };

  const publishedAt = v.publishedAt
    ? new Date(`${v.publishedAt}T09:00:00+06:00`)
    : status === "PUBLISHED"
      ? (before?.publishedAt ?? new Date())
      : (before?.publishedAt ?? null);

  const data = {
    slug,
    title: v.title,
    excerpt: v.excerpt,
    category: v.category,
    author: v.author,
    tags: v.tags,
    coverImage: v.coverImage || null,
    body: body as unknown as Prisma.InputJsonObject,
    readMinutes: readMinutesOf(body),
    status,
    publishedAt,
    updatedById: staff.id,
  } as const;

  const saved = id
    ? await prisma.post.update({ where: { id }, data, select: { id: true } })
    : await prisma.post.create({
        data: { ...data, createdById: staff.id },
        select: { id: true },
      });

  // Photos taken out of the article (or a replaced cover) are deleted
  if (before) {
    const now = new Set([
      ...imagesOf(body),
      ...(data.coverImage ? [data.coverImage] : []),
    ]);
    const old = [
      ...imagesOf(sanitizeDoc(before.body)),
      ...(before.coverImage ? [before.coverImage] : []),
    ];
    await releasePostImages(old.filter((u) => !now.has(u)));
  }

  refreshBlog([slug, ...(before && before.slug !== slug ? [before.slug] : [])]);

  if (!id) redirect(`/admin/posts/${saved.id}?created=1`);
  return {
    ok: true,
    saved:
      v.intent === "publish"
        ? "published"
        : v.intent === "unpublish"
          ? "unpublished"
          : status === "PUBLISHED"
            ? "updated"
            : "draft",
    savedAt: new Date().toISOString(),
  };
}

export async function deletePost(id: string): Promise<{ error?: string }> {
  await requireAdmin();
  const post = await prisma.post.findUnique({
    where: { id },
    select: { slug: true, coverImage: true, body: true },
  });
  if (!post) return { error: "This article no longer exists." };
  await prisma.post.delete({ where: { id } });
  await releasePostImages([
    ...imagesOf(sanitizeDoc(post.body)),
    ...(post.coverImage ? [post.coverImage] : []),
  ]);
  refreshBlog([post.slug]);
  redirect("/admin/posts?deleted=1");
}
