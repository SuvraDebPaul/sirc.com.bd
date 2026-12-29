// src/lib/admin/website/solution-actions.ts
// What a save of a solution area checks; the saving itself is in content-save.ts (reordering:
// content-order-actions.ts).
"use server";

import type { Prisma } from "@db/client";
import { z } from "zod";
import { splitServiceLine } from "@/config/menus/solutions-menu";
import { solutionGaps } from "@/lib/content/gaps";
import { prisma } from "@/lib/prisma";
import { renameSolutionLinks } from "./content-links";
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
  iconField,
  intentField,
  lines,
  tickedInOrder,
} from "./content-schema";

const schema = z.object({
  id: z.string().optional(),
  name: z
    .string()
    .trim()
    .min(3, "Give the solution area a name")
    .max(80, "Keep the name under 80 characters"),
  slug: z.string().trim().toLowerCase().max(80).optional(),
  icon: iconField,
  summary: z.string().trim().max(240, "Keep the summary under 240 characters"),
  intro: z.string().max(300_000, "The introduction is too long to save"),
  services: lines(30, 260, "line").refine(
    (l) => l.every((x) => splitServiceLine(x).name.length <= 80),
    "Keep the name of each service (before the colon) under 80 characters",
  ),
  outcomes: lines(12, 120, "line"),
  coreService: z.string().trim().max(100).default(""),
  highlightCategory: z.string().trim().max(100).default(""),
  highlightText: z
    .string()
    .trim()
    .max(80, "Keep the menu card text under 80 characters")
    .default(""),
  storyPost: z.string().trim().toLowerCase().max(100).default(""),
  coverImage: coverImageField,
  intent: intentField,
  updatedAt: z.string().optional(),
});

/** What a published solution can't do without; the other parts may follow later. */
const mustHave = (summary: string, jobs: number) =>
  solutionGaps({
    summary,
    jobs,
    text: true,
    outcomes: 1,
    cover: true,
    instruments: 1,
    guide: true,
  });

export async function saveSolution(
  _prev: ContentFormState,
  formData: FormData,
): Promise<ContentFormState> {
  return saveContent("solutions", formData, {
    schema,
    repeated: ["productCategories"],
    titleOf: (v) => v.name,
    example: "cable-testing",
    compare: ["productCategories"],
    data: async (v, before) => {
      const intro = readText(v.intro, "The introduction");
      const [categories, service] = await Promise.all([
        // Only real top-level categories
        prisma.category.findMany({
          where: { parentId: null },
          select: { slug: true },
        }),
        // Any core service, drafts included (the page only shows it once it's published)
        v.coreService
          ? prisma.service.findUnique({
              where: { slug: v.coreService },
              select: { id: true },
            })
          : null,
      ]);
      if (v.coreService && !service)
        stopAt("coreService", "Pick a service from the list");
      const slugs = new Set(categories.map((c) => c.slug));
      return {
        data: {
          name: v.name,
          icon: v.icon || null,
          summary: v.summary,
          intro: intro as unknown as Prisma.InputJsonObject,
          services: v.services,
          outcomes: v.outcomes,
          productCategories: tickedInOrder(
            formData,
            "productCategories",
            slugs,
            before?.productCategories as string[] | undefined,
          ),
          coreService: v.coreService || null,
          highlightCategory: slugs.has(v.highlightCategory)
            ? v.highlightCategory
            : null,
          highlightText: v.highlightText,
          storyPost: v.storyPost || null,
          coverImage: v.coverImage || null,
        } satisfies Prisma.SolutionUncheckedUpdateInput,
        missing: mustHave(v.summary, v.services.length),
      };
    },
    renamed: renameSolutionLinks,
    linkedFrom: ["services", "industries", "activities"],
  });
}

/** Signed ticket for uploading a photo of a solution area. */
export async function getSolutionImageTicket(slug: string) {
  return contentTicket("solutions", slug);
}

/** Uploaded in the editor but never saved (e.g. the photo was removed again). */
export async function discardSolutionImages(urls: string[]) {
  await discardContentImages("solutions", urls);
}

/** Puts a solution area on the website or takes it off, from the list. */
export async function showSolution(id: string, on: boolean) {
  return showContent("solutions", id, on, ["summary", "services"], (row) =>
    mustHave(String(row.summary), (row.services as string[]).length),
  );
}

/** Deletes one. Goes back to the list, unless it was deleted from there (`stay`). */
export async function deleteSolution(id: string, stay = false) {
  return deleteContent("solutions", id, stay);
}
