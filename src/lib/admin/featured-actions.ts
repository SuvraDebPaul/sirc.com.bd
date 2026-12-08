// src/lib/admin/featured-actions.ts
// Home-page slider: add, edit, reorder, show/hide and (admins only) remove slides.
// A slide is a product group (title, text, group photo) listing the models it covers.
// Changes show on the home page straight away (the "hero" cache tag).
"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { SPEC_ICON_IDS } from "@/components/home/spec-icon";
import { toSlug } from "@/config/site";
import { requireAdmin, requireStaff } from "@/lib/auth/session";
import { modelLabel } from "@/lib/catalog/hero";
import {
  createUploadTicket,
  destroyImage,
  publicIdFromUrl,
  UPLOAD_FOLDERS,
  type UploadTicket,
} from "@/lib/images/cloudinary";
import { prisma } from "@/lib/prisma";
import { MAX_SLIDE_MODELS, MAX_SLIDES } from "./featured";

export type FeaturedFormState = {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  updatedAt?: string;
};

const MAX_PRICE = 100_000_000;

const money = (label: string) =>
  z
    .string()
    .trim()
    .transform((v, ctx) => {
      if (!v) return null;
      const n = Number(v.replace(/[,৳\s]/g, ""));
      if (!Number.isInteger(n) || n < 1 || n > MAX_PRICE) {
        ctx.addIssue({
          code: "custom",
          message: `The ${label} must be a whole number of taka`,
        });
        return z.NEVER;
      }
      return n;
    });

/** Files in public/hero, our own Cloudinary uploads, or (last resort) any https image. */
const imageRef = z
  .string()
  .trim()
  .min(1, "Add a slide photo")
  .max(1000)
  .refine(
    (v) =>
      /^\/hero\/[\w.-]+\.(webp|png|jpe?g|avif)$/i.test(v) ||
      /^https:\/\/\S+$/.test(v),
    "Upload an image, or paste a link starting with https://",
  );

const jsonList = <T extends z.ZodTypeAny>(item: T, max: number, too: string) =>
  z
    .string()
    .transform((v, ctx) => {
      try {
        return JSON.parse(v || "[]") as unknown;
      } catch {
        ctx.addIssue({
          code: "custom",
          message: "This list could not be read",
        });
        return z.NEVER;
      }
    })
    .pipe(z.array(item).max(max, too));

const schema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, "Give the slide a title, e.g. Digital Multimeters")
      .max(60, "Keep the title under 60 characters"),
    text: z
      .string()
      .trim()
      .min(10, "Write a sentence or two about this range")
      .max(220, "Keep the text under 220 characters"),
    tagline: z.string().trim().max(80, "Keep the tagline under 80 characters"),
    priceMin: money("“from” price"),
    priceMax: money("“to” price"),
    image: imageRef,
    linkHref: z
      .string()
      .trim()
      .max(200)
      .refine(
        (v) => !v || /^\/[\w\-/]*$/.test(v),
        "Choose a page from the list, or enter a site address starting with /",
      ),
    active: z.boolean(),
    highlights: jsonList(
      z.object({
        label: z
          .string()
          .trim()
          .min(1, "Give each highlight a label")
          .max(40, "Keep labels under 40 characters"),
        value: z
          .string()
          .trim()
          .min(1, "Give each highlight a value")
          .max(40, "Keep values under 40 characters"),
        icon: z.enum(SPEC_ICON_IDS).optional(),
      }),
      6,
      "Pick at most 6 highlights",
    ),
    productIds: jsonList(
      z.string().uuid(),
      MAX_SLIDE_MODELS,
      `A slide can list at most ${MAX_SLIDE_MODELS} models`,
    ),
  })
  .superRefine((v, ctx) => {
    if (v.priceMax && !v.priceMin) {
      ctx.addIssue({
        code: "custom",
        path: ["priceMin"],
        message:
          "Enter the “from” price too (or clear both for price on request)",
      });
    } else if (v.priceMax && v.priceMin && v.priceMax <= v.priceMin) {
      ctx.addIssue({
        code: "custom",
        path: ["priceMax"],
        message: "Must be higher than the “from” price (or leave it empty)",
      });
    }
  });

function fieldErrorsOf(error: z.ZodError) {
  const out: Record<string, string> = {};
  for (const issue of error.issues)
    out[String(issue.path[0] ?? "form")] ??= issue.message;
  return out;
}

/** The home page re-renders. */
function refreshSlider() {
  updateTag("hero");
}

/** Delete an uploaded slide photo once no slide uses it any more. */
async function releaseImage(url: string) {
  const publicId = publicIdFromUrl(url, UPLOAD_FOLDERS.hero);
  if (!publicId) return;
  const inUse = await prisma.heroSlide.count({ where: { image: url } });
  if (!inUse) await destroyImage(publicId);
}

/* ----------------------------------------------------------------- save */

export async function saveFeatured(
  _prev: FeaturedFormState,
  formData: FormData,
): Promise<FeaturedFormState> {
  const staff = await requireStaff();
  const id = String(formData.get("id") ?? "") || null;
  const text = (k: string) => String(formData.get(k) ?? "");
  const parsed = schema.safeParse({
    title: text("title"),
    text: text("text"),
    tagline: text("tagline"),
    priceMin: text("priceMin"),
    priceMax: text("priceMax"),
    image: text("image"),
    linkHref: text("linkHref"),
    active: formData.get("active") === "on",
    highlights: text("highlights"),
    productIds: text("productIds"),
  });
  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: fieldErrorsOf(parsed.error),
    };
  }
  const { productIds, ...v } = parsed.data;

  // Keep only products that still exist, in the order given, once each
  const unique = [...new Set(productIds)];
  const existing = new Set(
    (
      await prisma.product.findMany({
        where: { id: { in: unique } },
        select: { id: true },
      })
    ).map((p) => p.id),
  );
  const models = unique
    .filter((pid) => existing.has(pid))
    .map((productId, i) => ({ productId, position: i + 1 }));

  const data = { ...v, updatedById: staff.id };

  if (!id) {
    const [count, last] = await Promise.all([
      prisma.heroSlide.count(),
      prisma.heroSlide.findFirst({
        orderBy: { position: "desc" },
        select: { position: true },
      }),
    ]);
    if (count >= MAX_SLIDES) {
      return {
        error: `The slider is full (${MAX_SLIDES} slides). Remove or reuse one first.`,
      };
    }
    const created = await prisma.heroSlide.create({
      data: {
        ...data,
        position: (last?.position ?? 0) + 1,
        products: { create: models },
      },
      select: { id: true },
    });
    refreshSlider();
    redirect(`/admin/featured/${created.id}?saved=1`);
  }

  const before = await prisma.heroSlide.findUnique({
    where: { id },
    select: { image: true, updatedAt: true },
  });
  if (!before) return { error: "This slide no longer exists." };
  const opened = text("updatedAt");
  if (opened && before.updatedAt.toISOString() !== opened) {
    return {
      error:
        "Someone else saved this slide while you were editing. Copy your changes, reload the page and try again.",
    };
  }

  const [, , after] = await prisma.$transaction([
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
  if (before.image !== v.image) await releaseImage(before.image);
  refreshSlider();
  refresh();
  return { ok: true, updatedAt: after.updatedAt.toISOString() };
}

/* ------------------------------------------------------- order, visibility */

export async function moveFeatured(id: string, direction: "up" | "down") {
  await requireStaff();
  const row = await prisma.heroSlide.findUnique({
    where: { id },
    select: { position: true },
  });
  if (!row) return { error: "This slide no longer exists." };
  const other = await prisma.heroSlide.findFirst({
    where:
      direction === "up"
        ? { position: { lt: row.position } }
        : { position: { gt: row.position } },
    orderBy: { position: direction === "up" ? "desc" : "asc" },
    select: { id: true, position: true },
  });
  if (!other) return { ok: true };
  // Positions are unique: park one slide at 0 while they swap
  await prisma.$transaction([
    prisma.heroSlide.update({ where: { id }, data: { position: 0 } }),
    prisma.heroSlide.update({
      where: { id: other.id },
      data: { position: row.position },
    }),
    prisma.heroSlide.update({
      where: { id },
      data: { position: other.position },
    }),
  ]);
  refreshSlider();
  refresh();
  return { ok: true };
}

export async function setFeaturedActive(id: string, active: boolean) {
  const staff = await requireStaff();
  await prisma.heroSlide.update({
    where: { id },
    data: { active, updatedById: staff.id },
  });
  refreshSlider();
  refresh();
  return { ok: true };
}

/** Admins only. The products themselves are untouched. */
export async function deleteFeatured(id: string) {
  await requireAdmin();
  const row = await prisma.heroSlide.findUnique({
    where: { id },
    select: { position: true, image: true },
  });
  if (!row) redirect("/admin/featured");

  // Its model list goes with it (cascade)
  await prisma.heroSlide.delete({ where: { id } });
  // Close the gap: move later slides up one, lowest first so positions never clash
  const later = await prisma.heroSlide.findMany({
    where: { position: { gt: row.position } },
    orderBy: { position: "asc" },
    select: { id: true, position: true },
  });
  await prisma.$transaction(
    later.map((r) =>
      prisma.heroSlide.update({
        where: { id: r.id },
        data: { position: r.position - 1 },
      }),
    ),
  );
  await releaseImage(row.image);
  refreshSlider();
  redirect("/admin/featured?removed=1");
}

/* --------------------------------------------------------------- helpers */

/** One upload into sirc/hero/, named after the slide title when there is one. */
export async function getHeroUploadTicket(
  title?: string,
): Promise<UploadTicket | { error: string }> {
  await requireStaff();
  return (
    createUploadTicket({
      folder: UPLOAD_FOLDERS.hero,
      name: toSlug(title ?? "").slice(0, 60) || "slide",
      tags: ["hero"],
    }) ?? {
      error:
        "Uploads aren't set up yet. Add the Cloudinary keys to the environment.",
    }
  );
}

export type PickerProduct = {
  id: string;
  name: string;
  /** Model number, or the name minus the brand. */
  label: string;
  brand: string | null;
  status: "ACTIVE" | "DRAFT" | "ARCHIVED";
  image: string | null;
};

/** Product search for the slide form's model picker. */
export async function searchProductsForSlide(
  q: string,
): Promise<PickerProduct[]> {
  await requireStaff();
  const term = q.trim().slice(0, 100);
  if (term.length < 2) return [];
  const rows = await prisma.product.findMany({
    where: {
      OR: [
        { name: { contains: term, mode: "insensitive" } },
        { model: { contains: term, mode: "insensitive" } },
        { sku: { contains: term, mode: "insensitive" } },
        { brand: { name: { contains: term, mode: "insensitive" } } },
        { category: { name: { contains: term, mode: "insensitive" } } },
      ],
    },
    orderBy: { name: "asc" },
    take: 30,
    select: {
      id: true,
      name: true,
      model: true,
      status: true,
      brand: { select: { name: true } },
      images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } },
    },
  });
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    label: modelLabel(r),
    brand: r.brand?.name ?? null,
    status: r.status,
    image: r.images[0]?.url ?? null,
  }));
}
