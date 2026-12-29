// src/lib/admin/website/service-actions.ts
// What a save of a core service checks; the saving itself is in content-save.ts (reordering:
// content-order-actions.ts).
"use server";

import type { Prisma } from "@db/client";
import { z } from "zod";
import { serviceGaps } from "@/lib/content/gaps";
import { parsePairs } from "@/lib/content/pairs";
import { prisma } from "@/lib/prisma";
import { renameServiceLinks } from "./content-links";
import {
  contentTicket,
  deleteContent,
  discardContentImages,
  readText,
  saveContent,
  showContent,
  stop,
  stopAt,
} from "./content-save";
import {
  type ContentFormState,
  coverImageField,
  iconField,
  intentField,
  lines,
  tickedInOrder,
} from "./content-schema";

const REPEATED = ["productCategories", "solutions"];

const schema = z.object({
  id: z.string().optional(),
  title: z
    .string()
    .trim()
    .min(3, "Give the service a name")
    .max(80, "Keep the name under 80 characters"),
  slug: z.string().trim().toLowerCase().max(80).optional(),
  icon: iconField,
  summary: z.string().trim().max(240, "Keep the summary under 240 characters"),
  overview: z.string().max(300_000, "The overview is too long to save"),
  scope: lines(20, 160, "line"),
  deliverables: lines(12, 160, "line"),
  process: z.string().max(40_000).default("[]"),
  faqs: z.string().max(60_000).default("[]"),
  coverImage: coverImageField,
  intent: intentField,
  updatedAt: z.string().optional(),
});

/** What a published service can't do without; the other parts may follow later. */
const mustHave = (summary: string, scope: number) =>
  serviceGaps({
    summary,
    scope,
    text: true,
    receives: 1,
    steps: 1,
    questions: 1,
    cover: true,
    instruments: 1,
    areas: 1,
  });

export async function saveService(
  _prev: ContentFormState,
  formData: FormData,
): Promise<ContentFormState> {
  return saveContent("services", formData, {
    schema,
    repeated: REPEATED,
    titleOf: (v) => v.title,
    example: "calibration",
    compare: ["productCategories", "solutions"],
    data: async (v, before) => {
      const overview = readText(v.overview, "The overview");
      const process = parsePairs(v.process, { max: 12 });
      const faqs = parsePairs(v.faqs, { max: 20 });
      if (!process || !faqs)
        stop("The steps or questions couldn't be read. Try again.");
      if (process.some((p) => !p.title))
        stopAt("process", "Give every step a title");
      if (faqs.some((p) => !p.title || !p.body))
        stopAt("faqs", "Give every question an answer, or remove it");

      const [categories, solutions] = await Promise.all([
        prisma.category.findMany({
          where: { parentId: null },
          select: { slug: true },
        }),
        prisma.solution.findMany({ select: { slug: true } }),
      ]);
      return {
        data: {
          title: v.title,
          icon: v.icon || null,
          summary: v.summary,
          overview: overview as unknown as Prisma.InputJsonObject,
          scope: v.scope,
          deliverables: v.deliverables,
          process: process as unknown as Prisma.InputJsonArray,
          faqs: faqs as unknown as Prisma.InputJsonArray,
          productCategories: tickedInOrder(
            formData,
            "productCategories",
            new Set(categories.map((c) => c.slug)),
            before?.productCategories as string[] | undefined,
          ),
          solutions: tickedInOrder(
            formData,
            "solutions",
            new Set(solutions.map((s) => s.slug)),
            before?.solutions as string[] | undefined,
          ),
          coverImage: v.coverImage || null,
        } satisfies Prisma.ServiceUncheckedUpdateInput,
        missing: mustHave(v.summary, v.scope.length),
      };
    },
    renamed: renameServiceLinks,
    linkedFrom: ["solutions", "industries", "activities"],
  });
}

/** Signed ticket for uploading a photo of a service. */
export async function getServiceImageTicket(slug: string) {
  return contentTicket("services", slug);
}

/** Uploaded in the editor but never saved (e.g. the photo was removed again). */
export async function discardServiceImages(urls: string[]) {
  await discardContentImages("services", urls);
}

/** Puts a service on the website or takes it off, from the list. */
export async function showService(id: string, on: boolean) {
  return showContent("services", id, on, ["summary", "scope"], (row) =>
    mustHave(String(row.summary), (row.scope as string[]).length),
  );
}

/** Deletes one. Goes back to the list, unless it was deleted from there (`stay`). */
export async function deleteService(id: string, stay = false) {
  return deleteContent("services", id, stay);
}
