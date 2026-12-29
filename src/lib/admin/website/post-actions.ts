// src/lib/admin/website/post-actions.ts
// What a save of an article checks; the saving itself is in content-save.ts.
"use server";

import type { Prisma } from "@db/client";
import { z } from "zod";
import { postGaps } from "@/lib/content/gaps";
import {
  isEmptyDoc,
  type RichDoc,
  readMinutesOf,
  sanitizeDoc,
} from "@/lib/content/rich-text";
import { knownSpelling } from "@/lib/content/topics";
import {
  contentTicket,
  deleteContent,
  discardContentImages,
  readText,
  saveContent,
  showContent,
} from "./content-save";
import {
  type ContentFormState,
  coverImageField,
  intentField,
} from "./content-schema";
import { topicNamesInUse } from "./topics";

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

/** What a published article can't do without. */
const mustHave = (summary: string, body: RichDoc, cover: string) =>
  postGaps({ summary, text: !isEmptyDoc(body), cover, productLinks: true });

export async function savePost(
  _prev: ContentFormState,
  formData: FormData,
): Promise<ContentFormState> {
  return saveContent("posts", formData, {
    schema,
    titleOf: (v) => v.title,
    example: "choosing-a-multimeter",
    compare: ["publishedAt"],
    data: async (v, before, status) => {
      const body = readText(v.body, "The article text");
      // "earthing" joins the articles under "Earthing"
      const known = await topicNamesInUse(v.id);
      const published = before?.publishedAt as Date | null | undefined;
      return {
        data: {
          title: v.title,
          excerpt: v.excerpt,
          category: knownSpelling(v.category, known.category),
          author: v.author,
          tags: [...new Set(v.tags.map((t) => knownSpelling(t, known.tag)))],
          coverImage: v.coverImage || null,
          body: body as unknown as Prisma.InputJsonObject,
          readMinutes: readMinutesOf(body),
          publishedAt: v.publishedAt
            ? new Date(`${v.publishedAt}T09:00:00+06:00`)
            : (published ?? (status === "PUBLISHED" ? new Date() : null)),
        } satisfies Prisma.PostUncheckedUpdateInput,
        missing: mustHave(v.excerpt, body, v.coverImage),
      };
    },
  });
}

/** Signed ticket for uploading a photo of an article. */
export async function getPostImageTicket(slug: string) {
  return contentTicket("posts", slug);
}

/** Uploaded in the editor but never saved (e.g. the photo was removed again). */
export async function discardPostImages(urls: string[]) {
  await discardContentImages("posts", urls);
}

/** Puts an article on the website or takes it off, from the list. */
export async function showPost(id: string, on: boolean) {
  return showContent(
    "posts",
    id,
    on,
    ["excerpt", "body", "publishedAt"],
    (row) => mustHave(String(row.excerpt), sanitizeDoc(row.body), "later"),
    (row) => ({ publishedAt: row.publishedAt ?? new Date() }),
  );
}

/** Deletes one. Goes back to the list, unless it was deleted from there (`stay`). */
export async function deletePost(id: string, stay = false) {
  return deleteContent("posts", id, stay);
}
