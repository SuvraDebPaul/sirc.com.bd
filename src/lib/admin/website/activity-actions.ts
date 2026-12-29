// src/lib/admin/website/activity-actions.ts
// What a save of a field activity checks; the saving itself is in content-save.ts (reordering:
// content-order-actions.ts).
"use server";

import type { Prisma } from "@db/client";
import { z } from "zod";
import { activityGaps } from "@/lib/content/gaps";
import { isEmptyDoc, sanitizeDoc } from "@/lib/content/rich-text";
import { linkTargets } from "./activities";
import {
  contentTicket,
  deleteContent,
  discardContentImages,
  readText,
  saveContent,
  showContent,
  stopAt,
} from "./content-save";
import {
  type ContentFormState,
  coverImageField,
  intentField,
} from "./content-schema";

const schema = z.object({
  id: z.string().optional(),
  title: z
    .string()
    .trim()
    .min(3, "Give the activity a title")
    .max(100, "Keep the title under 100 characters"),
  slug: z.string().trim().toLowerCase().max(100).optional(),
  kind: z.string().trim().max(40, "Keep it under 40 characters").default(""),
  summary: z.string().trim().max(240, "Keep the summary under 240 characters"),
  body: z.string().max(400_000, "The text is too long to save"),
  relatedHref: z.string().trim().max(200).default(""),
  coverImage: coverImageField,
  intent: intentField,
  updatedAt: z.string().optional(),
});

/** What a published activity can't do without; the other parts may follow later. */
const mustHave = (summary: string, body: Parameters<typeof isEmptyDoc>[0]) =>
  activityGaps({
    summary,
    text: !isEmptyDoc(body),
    kind: "Audit",
    cover: true,
    link: true,
  });

export async function saveActivity(
  _prev: ContentFormState,
  formData: FormData,
): Promise<ContentFormState> {
  return saveContent("activities", formData, {
    schema,
    titleOf: (v) => v.title,
    example: "transformer-testing",
    data: async (v) => {
      const body = readText(v.body, "The text");
      if (
        v.relatedHref &&
        !(await linkTargets()).some((t) => t.href === v.relatedHref)
      )
        stopAt("relatedHref", "This page no longer exists. Pick another");
      return {
        data: {
          title: v.title,
          kind: v.kind,
          summary: v.summary,
          body: body as unknown as Prisma.InputJsonObject,
          relatedHref: v.relatedHref,
          coverImage: v.coverImage || null,
        } satisfies Prisma.FieldActivityUncheckedUpdateInput,
        missing: mustHave(v.summary, body),
      };
    },
  });
}

/** Signed ticket for uploading a photo of an activity. */
export async function getActivityImageTicket(slug: string) {
  return contentTicket("activities", slug);
}

/** Uploaded in the editor but never saved (e.g. the photo was removed again). */
export async function discardActivityImages(urls: string[]) {
  await discardContentImages("activities", urls);
}

/** Puts an activity on the website or takes it off, from the list. */
export async function showActivity(id: string, on: boolean) {
  return showContent("activities", id, on, ["summary", "body"], (row) =>
    mustHave(String(row.summary), sanitizeDoc(row.body)),
  );
}

/** Deletes one. Goes back to the list, unless it was deleted from there (`stay`). */
export async function deleteActivity(id: string, stay = false) {
  return deleteContent("activities", id, stay);
}
