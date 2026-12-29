// src/lib/admin/website/slide-actions.ts
// The slider of the home page: write, show, hide, move and delete slides. A slide is a
// product range (title, text, photo) with the models it covers. Staff can do everything
// except delete a slide and set how many there can be, which is for admins only. A photo that
// no slide uses any more is deleted from Cloudinary.
"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { SPEC_ICON_IDS } from "@/components/home/spec-icon";
import { toSlug } from "@/config/site";
import { productTextWhere } from "@/lib/admin/catalogue/product-search";
import { requireAdmin, requireStaff } from "@/lib/auth/session";
import { linkedProductsWhere } from "@/lib/catalog/hero";
import { SLIDE_LIMIT } from "@/lib/catalog/hero-slots";
import { blockers, slideGaps } from "@/lib/content/gaps";
import { TO_FIX } from "@/lib/forms/to-fix";
import {
  createUploadTicket,
  destroyImage,
  publicIdFromUrl,
  UPLOAD_FOLDERS,
  type UploadTicket,
} from "@/lib/images/cloudinary";
import { prisma } from "@/lib/prisma";
import {
  type ContentFormState,
  changedSince,
  fieldErrorsOf,
  intentField,
  nextStatus,
  savedKindOf,
  singleFields,
} from "./content-schema";
import {
  MAX_SLIDE_MODELS,
  modelPick,
  type SlideModel,
  slideLimit,
  toModel,
} from "./slides";

const money = z
  .string()
  .trim()
  .default("")
  .transform((v, ctx) => {
    if (!v) return null;
    const n = Number(v.replace(/[,৳\s]/g, ""));
    if (!Number.isInteger(n) || n < 1 || n > 100_000_000) {
      ctx.addIssue({ code: "custom", message: "Use a whole number of taka" });
      return z.NEVER;
    }
    return n;
  });

const jsonList = <T extends z.ZodTypeAny>(item: T, max: number, too: string) =>
  z
    .string()
    .default("[]")
    .transform((v, ctx) => {
      try {
        return JSON.parse(v || "[]") as unknown;
      } catch {
        ctx.addIssue({ code: "custom", message: "This couldn't be read" });
        return z.NEVER;
      }
    })
    .pipe(z.array(item).max(max, too));

const schema = z
  .object({
    id: z.string().optional(),
    title: z
      .string()
      .trim()
      .min(3, "Give the slide a title, e.g. Digital Multimeters")
      .max(60, "Keep the title under 60 characters"),
    text: z.string().trim().max(220, "Keep the text under 220 characters"),
    tagline: z.string().trim().max(80, "Keep it under 80 characters"),
    priceMin: money,
    priceMax: money,
    // Files in public/hero, our own uploads, or (last resort) any https image
    coverImage: z
      .string()
      .trim()
      .max(1000)
      .refine(
        (v) =>
          !v ||
          /^\/hero\/[\w.-]+\.(webp|png|jpe?g|avif)$/i.test(v) ||
          /^https:\/\/\S+$/.test(v),
        "Use a secure link starting with https://",
      ),
    linkHref: z
      .string()
      .trim()
      .max(200)
      .refine((v) => !v || /^\/[\w\-/]*$/.test(v), "Choose a page"),
    highlights: jsonList(
      z.object({
        label: z
          .string()
          .trim()
          .min(1, "Give each highlight a name")
          .max(40, "Keep names under 40 characters"),
        value: z
          .string()
          .trim()
          .min(1, "Give each highlight a value")
          .max(40, "Keep values under 40 characters"),
        icon: z.enum(SPEC_ICON_IDS).optional(),
      }),
      6,
      "A slide has room for 6 highlights",
    ),
    productIds: jsonList(
      z.uuid(),
      MAX_SLIDE_MODELS,
      `A slide can have up to ${MAX_SLIDE_MODELS} models`,
    ),
    intent: intentField,
    updatedAt: z.string().optional(),
  })
  .superRefine((v, ctx) => {
    if (v.priceMax && !v.priceMin)
      ctx.addIssue({
        code: "custom",
        path: ["priceMin"],
        message: "Fill in this price too, or empty both",
      });
    else if (v.priceMax && v.priceMin && v.priceMax <= v.priceMin)
      ctx.addIssue({
        code: "custom",
        path: ["priceMax"],
        message: "Use a higher price than the first, or leave it empty",
      });
  });

/** What a slide can't be shown without; the rest may follow later. */
const mustHave = (s: { text: string; image: string }) =>
  blockers(
    slideGaps({
      text: s.text,
      photo: s.image,
      tagline: "Later",
      models: 1,
      highlights: 1,
      link: true,
    }),
  );

/** Why the home page can't show one more, when it's full. */
async function noRoom(role: string): Promise<string | undefined> {
  const [max, showing] = await Promise.all([
    slideLimit(),
    prisma.heroSlide.count({ where: { active: true } }),
  ]);
  if (showing < max) return;
  return `The home page shows ${max} slides at most, and it has them all. Hide another one first${
    role === "ADMIN" ? ", or raise the limit on the Home slider page" : ""
  }.`;
}

function refreshSlider() {
  updateTag("hero");
  refresh();
}

/** Deletes an uploaded photo once no slide uses it any more. Other links are left alone. */
async function releasePhoto(url: string) {
  const publicId = publicIdFromUrl(url, UPLOAD_FOLDERS.hero);
  if (!publicId) return;
  const inUse = await prisma.heroSlide.count({ where: { image: url } });
  if (!inUse) await destroyImage(publicId);
}

/** Signed ticket for uploading a photo into sirc/hero, named after the slide. */
export async function getSlideImageTicket(
  name: string,
): Promise<UploadTicket | { error: string }> {
  await requireStaff();
  return (
    createUploadTicket({
      folder: UPLOAD_FOLDERS.hero,
      name: toSlug(name).slice(0, 60) || "slide",
      tags: ["hero"],
    }) ?? {
      error:
        "Uploads aren't set up yet. Add the Cloudinary keys to the environment.",
    }
  );
}

/** Uploaded in the form but never saved into a slide (e.g. replaced before saving). */
export async function discardSlideImages(urls: string[]) {
  await requireStaff();
  for (const url of new Set(urls.slice(0, 20))) await releasePhoto(url);
}

export async function saveSlide(
  _prev: ContentFormState,
  formData: FormData,
): Promise<ContentFormState> {
  const staff = await requireStaff();
  const parsed = schema.safeParse(singleFields(formData, []));
  if (!parsed.success)
    return { error: TO_FIX, fieldErrors: fieldErrorsOf(parsed.error) };
  const v = parsed.data;
  const id = v.id || undefined;

  const before = id
    ? await prisma.heroSlide.findUnique({
        where: { id },
        select: { active: true, image: true, updatedAt: true },
      })
    : null;
  if (id && !before) return { error: "This slide no longer exists." };
  const changed = before && changedSince(v.updatedAt, before.updatedAt);
  if (changed) return { error: changed };

  const status = nextStatus(
    v.intent,
    before ? (before.active ? "PUBLISHED" : "DRAFT") : undefined,
  );
  const missing = mustHave({ text: v.text, image: v.coverImage });
  if (status === "PUBLISHED" && Object.keys(missing).length)
    return {
      error: "Add the missing parts before showing it.",
      fieldErrors: missing,
    };
  if (status === "PUBLISHED" && !before?.active) {
    const full = await noRoom(staff.role);
    if (full) return { error: full };
  }

  // Only products that still exist, once each, in the order of the form
  const ids = [...new Set(v.productIds)];
  const existing = new Set(
    (
      await prisma.product.findMany({
        where: { id: { in: ids } },
        select: { id: true },
      })
    ).map((p) => p.id),
  );
  const models = ids
    .filter((p) => existing.has(p))
    .map((productId, i) => ({ productId, position: i + 1 }));

  const data = {
    title: v.title,
    text: v.text,
    tagline: v.tagline,
    priceMin: v.priceMin,
    priceMax: v.priceMax,
    image: v.coverImage,
    highlights: v.highlights,
    linkHref: v.linkHref,
    active: status === "PUBLISHED",
    updatedById: staff.id,
  };

  if (!id || !before) {
    // New slides go to the end
    const { _max } = await prisma.heroSlide.aggregate({
      _max: { position: true },
    });
    const created = await prisma.heroSlide.create({
      data: {
        ...data,
        position: (_max.position ?? 0) + 1,
        products: { create: models },
      },
      select: { id: true },
    });
    refreshSlider();
    redirect(`/admin/featured/${created.id}?created=1`);
  }

  const [, , saved] = await prisma.$transaction([
    prisma.heroSlideProduct.deleteMany({ where: { slideId: id } }),
    prisma.heroSlideProduct.createMany({
      data: models.map((m) => ({ ...m, slideId: id })),
    }),
    prisma.heroSlide.update({
      where: { id },
      data,
      select: { updatedAt: true },
    }),
  ]);
  if (before.image !== v.coverImage) await releasePhoto(before.image);
  refreshSlider();
  return {
    ok: true,
    saved: savedKindOf(v.intent, status),
    updatedAt: saved.updatedAt.toISOString(),
  };
}

/**
 * Straight in the database, so moving a slide doesn't count as editing it: nobody with one
 * open is told that someone else changed it.
 */
export async function moveSlide(
  id: string,
  direction: "up" | "down",
): Promise<void> {
  await requireStaff();
  await prisma.$transaction(async (tx) => {
    const slides = await tx.$queryRaw<{ id: string; position: number }[]>`
      SELECT id, position FROM hero_slides ORDER BY position FOR UPDATE`;
    const i = slides.findIndex((s) => s.id === id);
    const one = slides[i];
    const other = slides[direction === "up" ? i - 1 : i + 1];
    if (!one || !other) return;
    // Two slides can't have the same place, so one waits at 0 while they change
    for (const [slide, position] of [
      [one, 0],
      [other, one.position],
      [one, other.position],
    ] as const)
      await tx.$executeRaw`
        UPDATE hero_slides SET position = ${position} WHERE id = ${slide.id}`;
  });
  refreshSlider();
}

/** Shows or hides a slide, from the list. */
export async function showSlide(
  id: string,
  on: boolean,
): Promise<{ error?: string }> {
  const staff = await requireStaff();
  const s = await prisma.heroSlide.findUnique({
    where: { id },
    select: { active: true, text: true, image: true },
  });
  if (!s) return { error: "This slide no longer exists." };
  const [first] = Object.values(mustHave(s));
  if (on && first) return { error: `${first}.` };
  const full = on && !s.active && (await noRoom(staff.role));
  if (full) return { error: full };
  await prisma.heroSlide.update({
    where: { id },
    data: { active: on, updatedById: staff.id },
  });
  refreshSlider();
  return {};
}

/**
 * How many slides the home page shows at most. When more are showing, the last ones are
 * hidden; they stay in the list.
 */
export async function saveSlideLimit(
  typed: string,
): Promise<{ error?: string }> {
  const staff = await requireAdmin();
  const max = /^\d{1,3}$/.test(typed.trim()) ? Number(typed) : 0;
  if (max < SLIDE_LIMIT.min || max > SLIDE_LIMIT.max)
    return {
      error: `Enter a number from ${SLIDE_LIMIT.min} to ${SLIDE_LIMIT.max}.`,
    };
  const found = await prisma.$transaction(async (tx) => {
    const { count } = await tx.siteSettings.updateMany({
      where: { id: 1 },
      data: { heroSlidesMax: max },
    });
    const over = await tx.heroSlide.findMany({
      where: { active: true },
      orderBy: { position: "asc" },
      skip: max,
      select: { id: true },
    });
    if (count && over.length)
      await tx.heroSlide.updateMany({
        where: { id: { in: over.map((s) => s.id) } },
        data: { active: false, updatedById: staff.id },
      });
    return count;
  });
  if (!found) return { error: "Save the Settings page once first." };
  refreshSlider();
  return {};
}

/** Deletes one; its products stay. Goes back to the list, unless deleted from there (`stay`). */
export async function deleteSlide(
  id: string,
  stay = false,
): Promise<{ error?: string }> {
  await requireAdmin();
  const s = await prisma.heroSlide.findUnique({
    where: { id },
    select: { position: true, image: true },
  });
  if (!s) return { error: "This slide no longer exists." };
  await prisma.$transaction(async (tx) => {
    // Its list of models goes with it
    await tx.heroSlide.delete({ where: { id } });
    // The slides after it move up, the first one first so that no two share a place
    const later = await tx.heroSlide.findMany({
      where: { position: { gt: s.position } },
      orderBy: { position: "asc" },
      select: { id: true },
    });
    for (const l of later)
      await tx.$executeRaw`
        UPDATE hero_slides SET position = position - 1 WHERE id = ${l.id}`;
  });
  await releasePhoto(s.image);
  refreshSlider();
  if (stay) return {};
  redirect("/admin/featured?deleted=1");
}

const FOUND = 30;

/** Products for the form's model list; with nothing typed, those on the page it opens. */
export async function findSlideModels(
  q: string,
  href: string,
): Promise<{ models: SlideModel[]; more: boolean }> {
  await requireStaff();
  const term = String(q).trim().slice(0, 100);
  const page = linkedProductsWhere(String(href));
  const where = term.length > 1 ? productTextWhere(term) : page;
  if (!where) return { models: [], more: false };
  const rows = await prisma.product.findMany({
    where,
    orderBy: { name: "asc" },
    take: FOUND + 1,
    select: modelPick,
  });
  return {
    models: rows.slice(0, FOUND).map(toModel),
    more: rows.length > FOUND,
  };
}
