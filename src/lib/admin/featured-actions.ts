// src/lib/admin/featured-actions.ts
// Home-page slider: add, edit, reorder, show/hide and (admins only) remove slides.
// Changes show on the home page straight away (the "hero" cache tag).
"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAdmin, requireStaff } from "@/lib/auth/session";
import {
  createUploadTicket,
  destroyImage,
  publicIdFromUrl,
  UPLOAD_FOLDERS,
  type UploadTicket,
} from "@/lib/images/cloudinary";
import { prisma } from "@/lib/prisma";
import { MAX_SLIDES } from "./featured";

export type FeaturedFormState = {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  updatedAt?: string;
};

const MAX_PRICE = 100_000_000;

const money = (label: string, required: boolean) =>
  z
    .string()
    .trim()
    .transform((v, ctx) => {
      if (!v) {
        if (required) {
          ctx.addIssue({ code: "custom", message: `Enter the ${label}` });
          return z.NEVER;
        }
        return null;
      }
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
  .min(1, "Add a slider image")
  .max(1000)
  .refine(
    (v) =>
      /^\/hero\/[\w.-]+\.(webp|png|jpe?g|avif)$/i.test(v) ||
      /^https:\/\/\S+$/.test(v),
    "Upload an image, or paste a link starting with https://",
  );

const schema = z
  .object({
    productId: z.string().uuid("Choose the product to feature"),
    tagline: z
      .string()
      .trim()
      .min(3, "Write a short tagline")
      .max(80, "Keep the tagline under 80 characters"),
    priceMin: money("price (from)", true).pipe(z.number()),
    priceMax: money("price (to)", false),
    heroImage: imageRef,
    calibrationIncluded: z.boolean(),
    active: z.boolean(),
    highlights: z
      .string()
      .transform((v, ctx) => {
        try {
          return JSON.parse(v || "[]") as unknown;
        } catch {
          ctx.addIssue({
            code: "custom",
            message: "Highlights could not be read",
          });
          return z.NEVER;
        }
      })
      .pipe(
        z
          .array(
            z.object({
              label: z
                .string()
                .trim()
                .min(1)
                .max(40, "Keep labels under 40 characters"),
              value: z
                .string()
                .trim()
                .min(1, "Give each highlight a value")
                .max(40, "Keep values under 40 characters"),
            }),
          )
          .max(6, "Pick at most 6 highlights"),
      ),
  })
  .superRefine((v, ctx) => {
    if (v.priceMax && v.priceMin && v.priceMax <= v.priceMin) {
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

/** The home page (and the product's own page, which links back to it) re-render. */
function refreshSlider() {
  updateTag("hero");
}

function log(productId: string, staffId: string, detail: string) {
  return prisma.activity.create({
    data: {
      subjectType: "PRODUCT",
      subjectId: productId,
      staffId,
      action: "slider",
      detail,
    },
  });
}

/** Delete an uploaded slider image once nothing uses it any more. */
async function releaseImage(url: string) {
  const publicId = publicIdFromUrl(url, UPLOAD_FOLDERS.hero);
  if (!publicId) return;
  const inUse = await prisma.featuredProduct.count({
    where: { heroImage: url },
  });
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
    productId: text("productId"),
    tagline: text("tagline"),
    priceMin: text("priceMin"),
    priceMax: text("priceMax"),
    heroImage: text("heroImage"),
    calibrationIncluded: formData.get("calibrationIncluded") === "on",
    active: formData.get("active") === "on",
    highlights: text("highlights"),
  });
  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: fieldErrorsOf(parsed.error),
    };
  }
  const v = parsed.data;

  const product = await prisma.product.findUnique({
    where: { id: v.productId },
    select: { id: true, name: true, featuredProduct: { select: { id: true } } },
  });
  if (!product)
    return { fieldErrors: { productId: "This product no longer exists" } };
  if (product.featuredProduct && product.featuredProduct.id !== id) {
    return {
      fieldErrors: { productId: "This product is already in the slider" },
    };
  }

  const data = {
    productId: v.productId,
    tagline: v.tagline,
    priceMin: v.priceMin,
    priceMax: v.priceMax,
    heroImage: v.heroImage,
    calibrationIncluded: v.calibrationIncluded,
    active: v.active,
    highlights: v.highlights,
  };

  if (!id) {
    const [count, last] = await Promise.all([
      prisma.featuredProduct.count(),
      prisma.featuredProduct.findFirst({
        orderBy: { position: "desc" },
        select: { position: true },
      }),
    ]);
    if (count >= MAX_SLIDES) {
      return {
        error: `The slider is full (${MAX_SLIDES} products). Remove or replace one first.`,
      };
    }
    const created = await prisma.featuredProduct.create({
      data: { ...data, position: (last?.position ?? 0) + 1 },
      select: { id: true },
    });
    await log(
      v.productId,
      staff.id,
      v.active
        ? "Added to the home-page slider"
        : "Added to the home-page slider (hidden)",
    );
    refreshSlider();
    redirect(`/admin/featured/${created.id}?saved=1`);
  }

  const before = await prisma.featuredProduct.findUnique({ where: { id } });
  if (!before) return { error: "This slide no longer exists." };
  const opened = text("updatedAt");
  if (opened && before.updatedAt.toISOString() !== opened) {
    return {
      error:
        "Someone else saved this slide while you were editing. Copy your changes, reload the page and try again.",
    };
  }

  const after = await prisma.featuredProduct.update({
    where: { id },
    data,
    select: { updatedAt: true },
  });
  if (before.productId !== v.productId) {
    await log(
      before.productId,
      staff.id,
      "Removed from the home-page slider (replaced)",
    );
    await log(
      v.productId,
      staff.id,
      `Added to the home-page slider (slot ${before.position})`,
    );
  } else {
    await log(v.productId, staff.id, "Edited its home-page slide");
  }
  if (before.heroImage !== v.heroImage) await releaseImage(before.heroImage);
  refreshSlider();
  refresh();
  return { ok: true, updatedAt: after.updatedAt.toISOString() };
}

/* ------------------------------------------------------- order, visibility */

export async function moveFeatured(id: string, direction: "up" | "down") {
  await requireStaff();
  const row = await prisma.featuredProduct.findUnique({
    where: { id },
    select: { position: true },
  });
  if (!row) return { error: "This slide no longer exists." };
  const other = await prisma.featuredProduct.findFirst({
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
    prisma.featuredProduct.update({ where: { id }, data: { position: 0 } }),
    prisma.featuredProduct.update({
      where: { id: other.id },
      data: { position: row.position },
    }),
    prisma.featuredProduct.update({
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
  const row = await prisma.featuredProduct.update({
    where: { id },
    data: { active },
    select: { productId: true },
  });
  await log(
    row.productId,
    staff.id,
    active
      ? "Shown in the home-page slider"
      : "Hidden from the home-page slider",
  );
  refreshSlider();
  refresh();
  return { ok: true };
}

/** Admins only. The product itself is untouched. */
export async function deleteFeatured(id: string) {
  const staff = await requireAdmin();
  const row = await prisma.featuredProduct.findUnique({
    where: { id },
    select: { productId: true, position: true, heroImage: true },
  });
  if (!row) redirect("/admin/featured");

  await prisma.featuredProduct.delete({ where: { id } });
  // Close the gap: move later slides up one, lowest first so positions never clash
  const later = await prisma.featuredProduct.findMany({
    where: { position: { gt: row.position } },
    orderBy: { position: "asc" },
    select: { id: true, position: true },
  });
  await prisma.$transaction(
    later.map((r) =>
      prisma.featuredProduct.update({
        where: { id: r.id },
        data: { position: r.position - 1 },
      }),
    ),
  );
  await log(row.productId, staff.id, "Removed from the home-page slider");
  await releaseImage(row.heroImage);
  refreshSlider();
  redirect("/admin/featured?removed=1");
}

/* --------------------------------------------------------------- helpers */

/** One upload into sirc/hero/, named after the slide's product when one is picked. */
export async function getHeroUploadTicket(
  productId?: string,
): Promise<UploadTicket | { error: string }> {
  await requireStaff();
  const product = productId
    ? await prisma.product.findUnique({
        where: { id: productId },
        select: { slug: true },
      })
    : null;
  return (
    createUploadTicket({
      folder: UPLOAD_FOLDERS.hero,
      name: product?.slug ?? "slide",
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
  brand: string | null;
  status: string;
  featured: boolean;
};

/** Product search for the slide form's picker. */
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
      ],
    },
    orderBy: { name: "asc" },
    take: 12,
    select: {
      id: true,
      name: true,
      status: true,
      brand: { select: { name: true } },
      featuredProduct: { select: { id: true } },
    },
  });
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    brand: r.brand?.name ?? null,
    status: r.status,
    featured: Boolean(r.featuredProduct),
  }));
}
