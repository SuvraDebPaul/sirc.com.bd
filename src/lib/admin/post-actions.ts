// src/lib/admin/post-actions.ts
// Write, publish, unpublish and delete articles.
// Staff can write, publish and unpublish. Only admins delete. Photos uploaded into a post
// are deleted from Cloudinary once no post uses them any more.
"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { toSlug } from "@/config/site";
import { releaseContentImages } from "@/lib/admin/content-images";
import {
  type ContentFormState,
  changedSince,
  coverImageField,
  fieldErrorsOf,
  intentField,
  nextStatus,
  SLUG,
  savedKindOf,
  singleFields,
  TO_FIX,
} from "@/lib/admin/content-schema";
import { requireAdmin, requireStaff } from "@/lib/auth/session";
import { blockers, postGaps } from "@/lib/content/gaps";
import {
  imagesOf,
  isEmptyDoc,
  readMinutesOf,
  sanitizeDoc,
} from "@/lib/content/rich-text";
import {
  createUploadTicket,
  folderPart,
  UPLOAD_FOLDERS,
  type UploadTicket,
} from "@/lib/images/cloudinary";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "../../../generated/prisma/client";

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
  coverImage: coverImageField,
  publishedAt: z
    .string()
    .trim()
    .refine((v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v), "Pick a date"),
  body: z.string().max(500_000, "The article is too long to save"),
  intent: intentField,
  updatedAt: z.string().optional(),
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

/** Uploaded in the editor but never saved into a post (e.g. the photo was removed). */
export async function discardPostImages(urls: string[]) {
  await requireStaff();
  await releaseContentImages("posts", urls.slice(0, 30));
}

function refreshBlog(slugs: string[]) {
  updateTag("posts");
  for (const s of slugs) updateTag(`post:${s}`);
  refresh();
}

export async function savePost(
  _prev: ContentFormState,
  formData: FormData,
): Promise<ContentFormState> {
  const staff = await requireStaff();
  const parsed = schema.safeParse(singleFields(formData, []));
  if (!parsed.success)
    return { error: TO_FIX, fieldErrors: fieldErrorsOf(parsed.error) };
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
      error: TO_FIX,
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
          updatedAt: true,
        },
      })
    : null;
  if (id && !before) return { error: "This article no longer exists." };
  const changed = before && changedSince(v.updatedAt, before.updatedAt);
  if (changed) return { error: changed };

  const status = nextStatus(v.intent, before?.status);

  // A published article needs everything a reader sees
  const missing = blockers(
    postGaps({
      summary: v.excerpt,
      text: !isEmptyDoc(body),
      cover: v.coverImage,
      productLinks: true,
    }),
  );
  if (status === "PUBLISHED" && Object.keys(missing).length)
    return {
      error: "Add the missing parts before publishing.",
      fieldErrors: missing,
    };

  const taken = await prisma.post.findFirst({
    where: { slug, ...(id ? { NOT: { id } } : {}) },
    select: { id: true },
  });
  if (taken)
    return {
      error: TO_FIX,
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
    ? await prisma.post.update({
        where: { id },
        data,
        select: { id: true, updatedAt: true },
      })
    : await prisma.post.create({
        data: { ...data, createdById: staff.id },
        select: { id: true, updatedAt: true },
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
    await releaseContentImages(
      "posts",
      old.filter((u) => !now.has(u)),
    );
  }

  refreshBlog([slug, ...(before && before.slug !== slug ? [before.slug] : [])]);

  if (!id) redirect(`/admin/posts/${saved.id}?created=1`);
  return {
    ok: true,
    saved: savedKindOf(v.intent, status),
    slug,
    updatedAt: saved.updatedAt.toISOString(),
  };
}

/** Puts an article on the website or takes it off, from the list. */
export async function showPost(
  id: string,
  on: boolean,
): Promise<{ error?: string }> {
  const staff = await requireStaff();
  const post = await prisma.post.findUnique({
    where: { id },
    select: { slug: true, excerpt: true, body: true, publishedAt: true },
  });
  if (!post) return { error: "This article no longer exists." };
  const [first] = Object.values(
    blockers(
      postGaps({
        summary: post.excerpt,
        text: !isEmptyDoc(sanitizeDoc(post.body)),
        cover: true,
        productLinks: true,
      }),
    ),
  );
  if (on && first) return { error: `${first}.` };
  await prisma.post.update({
    where: { id },
    data: {
      status: on ? "PUBLISHED" : "DRAFT",
      ...(on ? { publishedAt: post.publishedAt ?? new Date() } : {}),
      updatedById: staff.id,
    },
  });
  refreshBlog([post.slug]);
  return {};
}

/** Deletes an article. Goes back to the list, unless it was deleted from there (`stay`). */
export async function deletePost(
  id: string,
  stay = false,
): Promise<{ error?: string }> {
  await requireAdmin();
  const post = await prisma.post.findUnique({
    where: { id },
    select: { slug: true, coverImage: true, body: true },
  });
  if (!post) return { error: "This article no longer exists." };
  await prisma.post.delete({ where: { id } });
  await releaseContentImages("posts", [
    ...imagesOf(sanitizeDoc(post.body)),
    ...(post.coverImage ? [post.coverImage] : []),
  ]);
  refreshBlog([post.slug]);
  if (stay) return {};
  redirect("/admin/posts?deleted=1");
}
