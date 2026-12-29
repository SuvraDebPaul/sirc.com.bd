// src/lib/admin/website/industry-actions.ts
// What a save of an industry checks; the saving itself is in content-save.ts (reordering:
// content-order-actions.ts).
"use server";

import type { Prisma } from "@db/client";
import { z } from "zod";
import { industryGaps } from "@/lib/content/gaps";
import { parsePairs, sanitizePairs } from "@/lib/content/pairs";
import { prisma } from "@/lib/prisma";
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
  postedInOrder,
  tickedInOrder,
} from "./content-schema";

const REPEATED = ["products", "solutions", "services"];

const schema = z.object({
  id: z.string().optional(),
  name: z
    .string()
    .trim()
    .min(3, "Give the industry a name")
    .max(80, "Keep the name under 80 characters"),
  slug: z.string().trim().toLowerCase().max(80).optional(),
  icon: iconField,
  summary: z.string().trim().max(240, "Keep the summary under 240 characters"),
  intro: z.string().max(300_000, "The introduction is too long to save"),
  needs: z.string().max(40_000).default("[]"),
  highlightHref: z.string().trim().max(200).default(""),
  highlightTitle: z
    .string()
    .trim()
    .max(60, "Keep the card title under 60 characters")
    .default(""),
  highlightText: z
    .string()
    .trim()
    .max(80, "Keep the card text under 80 characters")
    .default(""),
  storyPost: z.string().trim().toLowerCase().max(100).default(""),
  coverImage: coverImageField,
  intent: intentField,
  updatedAt: z.string().optional(),
});

/** What a published industry can't do without; the other parts may follow later. */
const mustHave = (summary: string, needs: number) =>
  industryGaps({
    summary,
    needs,
    text: true,
    instruments: 1,
    areas: 1,
    services: 1,
    cover: true,
    guide: true,
  });

export async function saveIndustry(
  _prev: ContentFormState,
  formData: FormData,
): Promise<ContentFormState> {
  return saveContent("industries", formData, {
    schema,
    repeated: REPEATED,
    titleOf: (v) => v.name,
    example: "oil-gas",
    compare: ["solutions", "services"],
    data: async (v, before) => {
      const intro = readText(v.intro, "The introduction");
      const needs = parsePairs(v.needs, { max: 12, title: 80, body: 400 });
      if (!needs) stop("The needs couldn't be read. Try again.");
      if (needs.some((n) => !n.title))
        stopAt("needs", "Give every card a title, or remove it");

      const [categories, solutions, services] = await Promise.all([
        prisma.category.findMany({
          select: {
            slug: true,
            name: true,
            parent: { select: { slug: true } },
          },
        }),
        prisma.solution.findMany({ select: { slug: true, name: true } }),
        prisma.service.findMany({ select: { slug: true, title: true } }),
      ]);
      // Products are "category" or "category/sub-category" references
      const refOf = (c: (typeof categories)[number]) =>
        c.parent ? `${c.parent.slug}/${c.slug}` : c.slug;

      // Menu card: a solution area, a service or a category, named after it by default
      const targets = new Map<string, string>([
        ...solutions.map((s) => [`/solutions/${s.slug}`, s.name] as const),
        ...services.map((s) => [`/services/${s.slug}`, s.title] as const),
        ...categories.map((c) => [`/category/${refOf(c)}`, c.name] as const),
      ]);
      if (v.highlightHref && !targets.has(v.highlightHref))
        stopAt("highlightHref", "Pick a page from the list");
      const highlightTitle = v.highlightHref
        ? v.highlightTitle || targets.get(v.highlightHref) || ""
        : "";
      if (v.highlightHref && !highlightTitle)
        stopAt("highlightTitle", "Give the menu card a title");

      return {
        data: {
          name: v.name,
          icon: v.icon || null,
          summary: v.summary,
          intro: intro as unknown as Prisma.InputJsonObject,
          needs: needs as unknown as Prisma.InputJsonArray,
          products: postedInOrder(
            formData,
            "products",
            new Set(categories.map(refOf)),
          ),
          solutions: tickedInOrder(
            formData,
            "solutions",
            new Set(solutions.map((s) => s.slug)),
            before?.solutions as string[] | undefined,
          ),
          services: tickedInOrder(
            formData,
            "services",
            new Set(services.map((s) => s.slug)),
            before?.services as string[] | undefined,
          ),
          highlightHref: v.highlightHref,
          highlightTitle,
          highlightText: v.highlightHref ? v.highlightText : "",
          storyPost: v.storyPost || null,
          coverImage: v.coverImage || null,
        } satisfies Prisma.IndustryUncheckedUpdateInput,
        missing: mustHave(v.summary, needs.length),
      };
    },
  });
}

/** Signed ticket for uploading a photo of an industry. */
export async function getIndustryImageTicket(slug: string) {
  return contentTicket("industries", slug);
}

/** Uploaded in the editor but never saved (e.g. the photo was removed again). */
export async function discardIndustryImages(urls: string[]) {
  await discardContentImages("industries", urls);
}

/** Puts an industry on the website or takes it off, from the list. */
export async function showIndustry(id: string, on: boolean) {
  return showContent("industries", id, on, ["summary", "needs"], (row) =>
    mustHave(String(row.summary), sanitizePairs(row.needs).length),
  );
}

/** Deletes one. Goes back to the list, unless it was deleted from there (`stay`). */
export async function deleteIndustry(id: string, stay = false) {
  return deleteContent("industries", id, stay);
}
