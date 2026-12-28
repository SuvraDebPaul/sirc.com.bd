// src/lib/admin/taxonomy-actions.ts
// Add, edit, reorder, hide and delete categories, subcategories and brands.
//
// Staff can add and edit. Only admins delete, and deleting takes the products with it:
// a category (and its subcategories) or a brand is removed together with every product
// filed under it, their photos and slider slides. Orders and quotation requests keep
// their copy of the product name, so sales history is unaffected.
"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { isCategoryIconName } from "@/config/category-icons";
import { toSlug } from "@/config/site";
import { renameCategoryLinks } from "@/lib/admin/content-links";
import { requireAdmin, requireStaff } from "@/lib/auth/session";
import {
  createUploadTicket,
  destroyImage,
  destroyImages,
  publicIdFromUrl,
  UPLOAD_FOLDERS,
  type UploadTicket,
} from "@/lib/images/cloudinary";
import { prisma } from "@/lib/prisma";

export type TaxonomyItem = {
  id: string;
  name: string;
  parentId: string | null;
};

export type TaxonomyFormState = {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  /** The saved item, so a product form can select it straight away. */
  item?: TaxonomyItem;
};

export type DeleteResult = { ok?: boolean; error?: string; products?: number };

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const base = {
  id: z.string().optional(),
  name: z
    .string()
    .trim()
    .min(2, "Enter a name")
    .max(80, "Keep it under 80 characters"),
  slug: z.string().trim().toLowerCase().max(80).optional(),
  isActive: z.preprocess((v) => v === "on" || v === "true", z.boolean()),
};

function fieldErrorsOf(error: z.ZodError) {
  const out: Record<string, string> = {};
  for (const issue of error.issues)
    out[String(issue.path[0] ?? "form")] ??= issue.message;
  return out;
}

/** The web address part: typed, or made from the name. */
function slugFor(slug: string | undefined, name: string) {
  const value = slug ? toSlug(slug) : toSlug(name);
  return SLUG.test(value) ? value : null;
}

/** Everything on the storefront that lists categories, brands or products. */
function refreshCatalog() {
  updateTag("catalog");
  refresh();
}

/* ------------------------------------------------------------ categories */

const categorySchema = z.object({
  ...base,
  parentId: z.string().optional(),
  description: z
    .string()
    .trim()
    .max(3000, "Keep it under 3,000 characters")
    .optional(),
  icon: z
    .string()
    .optional()
    .refine((v) => !v || isCategoryIconName(v), "Pick one of the icons"),
});

export async function saveCategory(
  _prev: TaxonomyFormState,
  formData: FormData,
): Promise<TaxonomyFormState> {
  await requireStaff();
  const parsed = categorySchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: fieldErrorsOf(parsed.error),
    };
  }
  const v = parsed.data;
  const id = v.id || undefined;
  const parentId = v.parentId || null;
  const slug = slugFor(v.slug, v.name);
  if (!slug) {
    return {
      fieldErrors: {
        slug: "Use letters, numbers and dashes, e.g. clamp-meters",
      },
    };
  }

  const before = id
    ? await prisma.category.findUnique({
        where: { id },
        select: {
          slug: true,
          parent: { select: { slug: true } },
          _count: { select: { children: true } },
        },
      })
    : null;
  if (id && !before) return { error: "This category no longer exists." };

  // Its address: "electrical" or "electrical/clamp-meters"
  let path = slug;
  if (parentId) {
    if (parentId === id)
      return {
        fieldErrors: { parentId: "A category can't sit inside itself." },
      };
    const parent = await prisma.category.findUnique({
      where: { id: parentId },
      select: { parentId: true, slug: true },
    });
    if (!parent) return { fieldErrors: { parentId: "Choose a category." } };
    path = `${parent.slug}/${slug}`;
    if (parent.parentId) {
      return {
        fieldErrors: {
          parentId: "Subcategories can only go inside a main category.",
        },
      };
    }
    if (before?._count.children) {
      return {
        fieldErrors: {
          parentId:
            "This category has subcategories, so it stays a main category.",
        },
      };
    }
  }

  const [slugTaken, nameTaken] = await Promise.all([
    prisma.category.findFirst({
      where: { slug, ...(id ? { NOT: { id } } : {}) },
      select: { id: true },
    }),
    prisma.category.findFirst({
      where: {
        parentId,
        name: { equals: v.name, mode: "insensitive" },
        ...(id ? { NOT: { id } } : {}),
      },
      select: { id: true },
    }),
  ]);
  const taken: Record<string, string> = {};
  if (nameTaken)
    taken.name = parentId
      ? "There is already a subcategory with this name here"
      : "There is already a category with this name";
  if (slugTaken)
    taken.slug = "This web address is already used by another category";
  if (Object.keys(taken).length) return { fieldErrors: taken };

  const data = {
    name: v.name,
    slug,
    parentId,
    description: v.description || null,
    // Only top-level categories show an icon (menus, category pages)
    icon: !parentId && v.icon ? v.icon : null,
    isActive: v.isActive,
  };
  let saved: { id: string };
  if (id && before) {
    const old = before.parent
      ? `${before.parent.slug}/${before.slug}`
      : before.slug;
    saved = await prisma.$transaction(async (tx) => {
      // Solution, service and industry pages keep leading to it
      if (old !== path) await renameCategoryLinks(tx, old, path);
      return tx.category.update({
        where: { id },
        data,
        select: { id: true },
      });
    });
    if (old !== path)
      for (const tag of ["solutions", "services", "industries"]) updateTag(tag);
  } else {
    // New categories go to the end of their list
    const last = await prisma.category.aggregate({
      where: { parentId },
      _max: { sortOrder: true },
    });
    saved = await prisma.category.create({
      data: { ...data, sortOrder: (last._max.sortOrder ?? -1) + 1 },
      select: { id: true },
    });
  }
  refreshCatalog();
  return { ok: true, item: { id: saved.id, name: v.name, parentId } };
}

/** Moves a category up or down among its siblings (the order used in every menu). */
export async function moveCategory(id: string, direction: "up" | "down") {
  await requireStaff();
  const current = await prisma.category.findUnique({
    where: { id },
    select: { parentId: true },
  });
  if (!current) return { error: "This category no longer exists." };
  const siblings = await prisma.category.findMany({
    where: { parentId: current.parentId },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: { id: true },
  });
  const i = siblings.findIndex((s) => s.id === id);
  const j = direction === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= siblings.length) return { ok: true };
  [siblings[i], siblings[j]] = [siblings[j], siblings[i]];
  // Renumber the whole list so equal sort orders can't get stuck
  await prisma.$transaction(
    siblings.map((s, n) =>
      prisma.category.update({ where: { id: s.id }, data: { sortOrder: n } }),
    ),
  );
  refreshCatalog();
  return { ok: true };
}

/** Puts a category or brand on the website, or takes it off. Nothing is deleted. */
export async function showOnWebsite(
  kind: "category" | "brand",
  id: string,
  isActive: boolean,
): Promise<{ error?: string }> {
  await requireStaff();
  const change = { where: { id }, data: { isActive } };
  const { count } = await (kind === "brand"
    ? prisma.brand.updateMany(change)
    : prisma.category.updateMany(change));
  if (!count) return { error: `This ${kind} no longer exists.` };
  refreshCatalog();
  return {};
}

/* ---------------------------------------------------------------- brands */

const brandSchema = z.object({
  ...base,
  logoUrl: z
    .string()
    .trim()
    .max(500, "This link is too long")
    .refine(
      (v) => !v || /^https:\/\/\S+$/.test(v),
      "Use a secure link starting with https://",
    )
    .optional(),
});

/** Signed ticket for uploading a brand logo straight to Cloudinary (sirc/brands). */
export async function getBrandLogoTicket(
  name: string,
): Promise<UploadTicket | { error: string }> {
  await requireStaff();
  return (
    createUploadTicket({
      folder: UPLOAD_FOLDERS.brands,
      name: toSlug(name) || "brand",
      tags: ["brand-logo"],
    }) ?? {
      error:
        "Uploads aren't set up yet. Add the Cloudinary keys to the environment.",
    }
  );
}

/** Deletes an uploaded logo once no brand uses it. Links to other sites are left alone. */
async function releaseLogo(url: string | null | undefined) {
  const publicId = url ? publicIdFromUrl(url, UPLOAD_FOLDERS.brands) : null;
  if (!publicId) return;
  if (!(await prisma.brand.count({ where: { logoUrl: url } })))
    await destroyImage(publicId);
}

/**
 * Logos uploaded in a brand dialog that was then cancelled, or replaced before saving.
 * Staff may delete images; only unused files in the brands folder are touched.
 */
export async function discardBrandLogos(urls: string[]) {
  await requireStaff();
  for (const url of urls.slice(0, 20)) await releaseLogo(url);
}

export async function saveBrand(
  _prev: TaxonomyFormState,
  formData: FormData,
): Promise<TaxonomyFormState> {
  await requireStaff();
  const parsed = brandSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: fieldErrorsOf(parsed.error),
    };
  }
  const v = parsed.data;
  const id = v.id || undefined;
  const slug = slugFor(v.slug, v.name);
  if (!slug) {
    return {
      fieldErrors: { slug: "Use letters, numbers and dashes, e.g. fluke" },
    };
  }
  const before = id
    ? await prisma.brand.findUnique({
        where: { id },
        select: { logoUrl: true },
      })
    : null;
  if (id && !before) return { error: "This brand no longer exists." };

  const [nameTaken, slugTaken] = await Promise.all([
    prisma.brand.findFirst({
      where: {
        name: { equals: v.name, mode: "insensitive" },
        ...(id ? { NOT: { id } } : {}),
      },
      select: { id: true },
    }),
    prisma.brand.findFirst({
      where: { slug, ...(id ? { NOT: { id } } : {}) },
      select: { id: true },
    }),
  ]);
  const taken: Record<string, string> = {};
  if (nameTaken) taken.name = "There is already a brand with this name";
  if (slugTaken)
    taken.slug = "This web address is already used by another brand";
  if (Object.keys(taken).length) return { fieldErrors: taken };

  const data = {
    name: v.name,
    slug,
    logoUrl: v.logoUrl || null,
    isActive: v.isActive,
  };
  const saved = id
    ? await prisma.brand.update({ where: { id }, data, select: { id: true } })
    : await prisma.brand.create({ data, select: { id: true } });
  if (before?.logoUrl !== data.logoUrl) await releaseLogo(before?.logoUrl);
  refreshCatalog();
  return { ok: true, item: { id: saved.id, name: v.name, parentId: null } };
}

/* ---------------------------------------------------------------- delete */

/** The typed confirmation must match the name (case and spaces don't matter). */
const confirms = (typed: string, name: string) =>
  typed.trim().replace(/\s+/g, " ").toLowerCase() ===
  name.trim().replace(/\s+/g, " ").toLowerCase();

type Filed = { categoryId?: { in: string[] }; brandId?: string };

/** Products with stock records can't be deleted, one by one or with their brand. */
async function stockProblem(products: Filed) {
  const n = await prisma.product.count({
    where: {
      ...products,
      OR: [{ stockChanges: { some: {} } }, { serials: { some: {} } }],
    },
  });
  return n
    ? `${n} of its products ${n === 1 ? "has" : "have"} stock records, so it can't be deleted. Hide it from the website instead.`
    : null;
}

/** What to clean up in Cloudinary once the products are gone. */
async function filesOf(productWhere: Filed) {
  const products = await prisma.product.findMany({
    where: productWhere,
    select: {
      id: true,
      images: {
        where: { publicId: { not: null } },
        select: { publicId: true },
      },
    },
  });
  return {
    ids: products.map((p) => p.id),
    photos: products.flatMap((p) =>
      p.images.map((i) => i.publicId).filter((x): x is string => Boolean(x)),
    ),
  };
}

/** Deletes uploaded photos that nothing else uses any more (e.g. a duplicated product). */
async function releaseFiles(photos: string[]) {
  const unused: string[] = [];
  for (let i = 0; i < photos.length; i += 100) {
    const chunk = photos.slice(i, i + 100);
    const still = await prisma.productImage.findMany({
      where: { OR: chunk.map((id) => ({ url: { contains: `/${id}.` } })) },
      select: { url: true },
    });
    for (const id of chunk)
      if (!still.some((s) => s.url.includes(`/${id}.`))) unused.push(id);
  }
  await destroyImages(unused);
}

export async function deleteCategory(
  id: string,
  typed: string,
): Promise<DeleteResult> {
  await requireAdmin();
  const category = await prisma.category.findUnique({
    where: { id },
    select: { name: true, children: { select: { id: true } } },
  });
  if (!category) return { error: "This category no longer exists." };
  if (!confirms(typed, category.name))
    return { error: `Type “${category.name}” to confirm.` };

  const categoryIds = [id, ...category.children.map((c) => c.id)];
  const problem = await stockProblem({ categoryId: { in: categoryIds } });
  if (problem) return { error: problem };
  const files = await filesOf({ categoryId: { in: categoryIds } });
  const [, removed] = await prisma.$transaction([
    prisma.activity.deleteMany({
      where: { subjectType: "PRODUCT", subjectId: { in: files.ids } },
    }),
    // Photos and slider model entries go with their product (cascade); slides stay;
    // orders keep their copy
    prisma.product.deleteMany({ where: { categoryId: { in: categoryIds } } }),
    prisma.category.deleteMany({ where: { parentId: id } }),
    prisma.category.delete({ where: { id } }),
  ]);
  await releaseFiles(files.photos);
  refreshCatalog();
  return { ok: true, products: removed.count };
}

export async function deleteBrand(
  id: string,
  typed: string,
): Promise<DeleteResult> {
  await requireAdmin();
  const brand = await prisma.brand.findUnique({
    where: { id },
    select: { name: true, logoUrl: true },
  });
  if (!brand) return { error: "This brand no longer exists." };
  if (!confirms(typed, brand.name))
    return { error: `Type “${brand.name}” to confirm.` };

  const problem = await stockProblem({ brandId: id });
  if (problem) return { error: problem };
  const files = await filesOf({ brandId: id });
  const [, removed] = await prisma.$transaction([
    prisma.activity.deleteMany({
      where: { subjectType: "PRODUCT", subjectId: { in: files.ids } },
    }),
    prisma.product.deleteMany({ where: { brandId: id } }),
    prisma.brand.delete({ where: { id } }),
  ]);
  await releaseFiles(files.photos);
  await releaseLogo(brand.logoUrl);
  refreshCatalog();
  return { ok: true, products: removed.count };
}
