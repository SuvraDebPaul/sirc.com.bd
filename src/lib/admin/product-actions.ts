// src/lib/admin/product-actions.ts
// Create, edit, publish, duplicate and delete products, and manage their photos.
//
// Permissions (see the staff rules): staff can add and edit products and add or delete
// photos; only admins can delete a product. Every action checks this itself.
"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { toSlug } from "@/config/site";
import { requireAdmin, requireStaff } from "@/lib/auth/session";
import { isUniqueClash } from "@/lib/forms/request-info";
import {
  createUploadTicket,
  destroyImage,
  isOwnCloudinaryUrl,
  productFolder,
  removeEmptyProductFolders,
  UPLOAD_FOLDERS,
  type UploadTicket,
} from "@/lib/images/cloudinary";
import { prisma } from "@/lib/prisma";
import { productStatuses, productStatusName } from "./labels";

export type ProductFormState = {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  /** New updatedAt after a save, so the next save's conflict check uses it. */
  updatedAt?: string;
};

/* ------------------------------------------------------------ validation */

const MAX_PRICE = 100_000_000;

const optText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep this under ${max} characters`)
    .transform((v) => v || null);

const optInt = (min: number, max: number, label: string) =>
  z
    .string()
    .trim()
    .transform((v, ctx) => {
      if (!v) return null;
      const n = Number(v.replace(/[,৳\s]/g, ""));
      if (!Number.isInteger(n) || n < min || n > max) {
        ctx.addIssue({
          code: "custom",
          message: `${label} must be a whole number from ${min} to ${max.toLocaleString("en")}`,
        });
        return z.NEVER;
      }
      return n;
    });

const lines = (maxLines: number, maxLen: number) =>
  z
    .string()
    .transform((v) =>
      v
        .split(/\r?\n/)
        .map((l) => l.replace(/^[-•*]\s*/, "").trim())
        .filter(Boolean),
    )
    .pipe(
      z
        .array(
          z.string().max(maxLen, `Keep each line under ${maxLen} characters`),
        )
        .max(maxLines, `At most ${maxLines} lines`),
    );

const jsonRows = <T extends z.ZodTypeAny>(row: T, max: number, label: string) =>
  z
    .string()
    .transform((v, ctx) => {
      try {
        return JSON.parse(v || "[]") as unknown;
      } catch {
        ctx.addIssue({ code: "custom", message: `${label} could not be read` });
        return z.NEVER;
      }
    })
    .pipe(z.array(row).max(max, `At most ${max} ${label.toLowerCase()}`));

const schema = z
  .object({
    name: z.string().trim().min(2, "Enter the product name").max(200),
    slug: z
      .string()
      .trim()
      .toLowerCase()
      .max(120)
      .transform((v) => v || "")
      .refine((v) => !v || /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v), {
        message: "Use lowercase letters, numbers and dashes only",
      }),
    model: optText(100),
    sku: optText(64),
    summary: optText(400),
    description: optText(20_000),
    categoryId: z.string().uuid("Choose a category"),
    brandId: z
      .string()
      .transform((v) => v || null)
      .pipe(z.string().uuid().nullable()),
    status: z.enum(["ACTIVE", "DRAFT", "ARCHIVED"]),
    priceMode: z.enum(["FIXED", "QUOTE"]),
    price: optInt(1, MAX_PRICE, "Price"),
    compareAtPrice: optInt(1, MAX_PRICE, "Was price"),
    stockStatus: z.enum(["IN_STOCK", "ON_ORDER", "OUT_OF_STOCK"]),
    stockQty: optInt(0, 1_000_000, "Quantity"),
    warrantyMonths: optInt(0, 120, "Warranty"),
    countryOfOrigin: optText(60),
    isFeatured: z.boolean(),
    features: lines(20, 300),
    includes: lines(40, 200),
    accessories: lines(40, 200),
    specs: jsonRows(
      z.object({
        label: z.string().trim().min(1).max(120),
        value: z.string().trim().max(500),
      }),
      100,
      "Specifications",
    ),
    documents: jsonRows(
      z.object({
        title: z.string().trim().min(1, "Give each document a title").max(160),
        url: z
          .string()
          .trim()
          .max(1000)
          .refine(
            (u) => !u || /^https:\/\//.test(u),
            "Document links must start with https://",
          ),
      }),
      20,
      "Documents",
    ),
  })
  .superRefine((v, ctx) => {
    if (v.priceMode === "FIXED" && !v.price) {
      ctx.addIssue({
        code: "custom",
        path: ["price"],
        message: "Enter the price, or choose “Price on request”",
      });
    }
    if (v.compareAtPrice && v.price && v.compareAtPrice <= v.price) {
      ctx.addIssue({
        code: "custom",
        path: ["compareAtPrice"],
        message: "The was price must be higher than the price",
      });
    }
  });

type ProductInput = z.infer<typeof schema>;

function readForm(formData: FormData) {
  const text = (k: string) => String(formData.get(k) ?? "");
  return schema.safeParse({
    name: text("name"),
    slug: text("slug"),
    model: text("model"),
    sku: text("sku"),
    summary: text("summary"),
    description: text("description"),
    categoryId: text("categoryId"),
    brandId: text("brandId"),
    status: text("status"),
    priceMode: text("priceMode"),
    price: text("price"),
    compareAtPrice: text("compareAtPrice"),
    stockStatus: text("stockStatus"),
    stockQty: text("stockQty"),
    warrantyMonths: text("warrantyMonths"),
    countryOfOrigin: text("countryOfOrigin"),
    isFeatured: formData.get("isFeatured") === "on",
    features: text("features"),
    includes: text("includes"),
    accessories: text("accessories"),
    specs: text("specs"),
    documents: text("documents"),
  });
}

const toData = (v: ProductInput, slug: string) => ({
  ...v,
  slug,
  // A "price on request" product keeps no price, so the storefront can't show a stale one
  price: v.priceMode === "FIXED" ? v.price : null,
  compareAtPrice: v.priceMode === "FIXED" ? v.compareAtPrice : null,
});

/** Field labels for the activity history ("Edited price, stock"). */
const fieldLabels: Partial<Record<keyof ProductInput, string>> = {
  name: "name",
  slug: "web address",
  model: "model",
  sku: "SKU",
  summary: "summary",
  description: "description",
  categoryId: "category",
  brandId: "brand",
  priceMode: "price type",
  price: "price",
  compareAtPrice: "was price",
  stockStatus: "stock",
  stockQty: "quantity",
  warrantyMonths: "warranty",
  countryOfOrigin: "country of origin",
  isFeatured: "recommended",
  features: "highlights",
  includes: "in the box",
  accessories: "accessories",
  specs: "specifications",
  documents: "documents",
};

async function uniqueSlug(base: string, excludeId?: string) {
  const root = base.slice(0, 110) || "product";
  for (let i = 1; i < 50; i++) {
    const candidate = i === 1 ? root : `${root}-${i}`;
    const clash = await prisma.product.findFirst({
      where: {
        slug: candidate,
        ...(excludeId ? { NOT: { id: excludeId } } : {}),
      },
      select: { id: true },
    });
    if (!clash) return candidate;
  }
  return `${root}-${Date.now().toString(36)}`;
}

/* ------------------------------------------------------ storefront cache */

/**
 * Re-render only the storefront pages that show these products. `structural` changes
 * (publish/unpublish, new category or brand, create, delete) also refresh counts and
 * listings across the catalogue.
 */
async function refreshStorefront(
  productIds: string[],
  extra: { slugs?: string[]; categoryIds?: string[]; brandIds?: string[] } = {},
  structural = false,
) {
  const products = await prisma.product.findMany({
    where: { id: { in: productIds } },
    select: {
      slug: true,
      categoryId: true,
      brandId: true,
      heroSlides: { select: { slideId: true }, take: 1 },
    },
  });
  const slugs = new Set([
    ...products.map((p) => p.slug),
    ...(extra.slugs ?? []),
  ]);
  const categoryIds = [
    ...products.map((p) => p.categoryId),
    ...(extra.categoryIds ?? []),
  ];
  const brandIds = [
    ...products.map((p) => p.brandId),
    ...(extra.brandIds ?? []),
  ].filter((b): b is string => Boolean(b));

  const [categories, brands] = await Promise.all([
    prisma.category.findMany({
      where: { id: { in: categoryIds } },
      select: { slug: true, parent: { select: { slug: true } } },
    }),
    prisma.brand.findMany({
      where: { id: { in: brandIds } },
      select: { slug: true },
    }),
  ]);

  const tags = new Set<string>(["search", "featured"]);
  for (const s of slugs) tags.add(`product:${s}`);
  for (const c of categories) tags.add(`category:${c.parent?.slug ?? c.slug}`);
  for (const b of brands) tags.add(`brand:${b.slug}`);
  // Product names, models and status show in the home slider's model lists
  if (products.some((p) => p.heroSlides.length)) tags.add("hero");
  if (structural)
    for (const t of ["categories", "brands", "stats", "hero"]) tags.add(t);
  for (const t of tags) updateTag(t);
}

function log(
  productId: string,
  staffId: string,
  action: string,
  detail: string,
) {
  return prisma.activity.create({
    data: {
      subjectType: "PRODUCT",
      subjectId: productId,
      staffId,
      action,
      detail,
    },
  });
}

function fieldErrorsOf(error: z.ZodError) {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    out[key] ??= issue.message;
  }
  return out;
}

/* ----------------------------------------------------------------- save */

export async function saveProduct(
  _prev: ProductFormState,
  formData: FormData,
): Promise<ProductFormState> {
  const staff = await requireStaff();
  const id = String(formData.get("id") ?? "") || null;
  const parsed = readForm(formData);
  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields.",
      fieldErrors: fieldErrorsOf(parsed.error),
    };
  }
  const v = parsed.data;

  const [category, brand] = await Promise.all([
    prisma.category.findUnique({
      where: { id: v.categoryId },
      select: { id: true },
    }),
    v.brandId
      ? prisma.brand.findUnique({
          where: { id: v.brandId },
          select: { id: true },
        })
      : null,
  ]);
  if (!category)
    return { fieldErrors: { categoryId: "This category no longer exists" } };
  if (v.brandId && !brand)
    return { fieldErrors: { brandId: "This brand no longer exists" } };

  try {
    if (!id) {
      const slug = await uniqueSlug(v.slug || toSlug(`${v.name}`));
      const created = await prisma.product.create({
        data: toData(v, slug),
        select: { id: true },
      });
      await log(
        created.id,
        staff.id,
        "created",
        `Created as ${productStatusName[v.status].toLowerCase()}`,
      );
      await refreshStorefront([created.id], {}, true);
      redirect(`/admin/products/${created.id}?saved=1`);
    }

    const before = await prisma.product.findUnique({ where: { id } });
    if (!before) return { error: "This product no longer exists." };

    // Someone else saved since this form was opened: don't silently overwrite their work
    const opened = String(formData.get("updatedAt") ?? "");
    if (opened && before.updatedAt.toISOString() !== opened) {
      return {
        error:
          "Someone else saved this product while you were editing. Copy your changes, reload the page and try again.",
      };
    }

    const slug =
      v.slug && v.slug !== before.slug
        ? await uniqueSlug(v.slug, id)
        : before.slug;
    const data = toData(v, slug);
    const after = await prisma.product.update({
      where: { id },
      data,
      select: { updatedAt: true },
    });

    const changed = (Object.keys(fieldLabels) as (keyof ProductInput)[]).filter(
      (k) =>
        JSON.stringify(before[k as keyof typeof before] ?? null) !==
        JSON.stringify(data[k] ?? null),
    );
    if (before.status !== v.status) {
      await log(
        id,
        staff.id,
        "status",
        `${productStatusName[before.status]} → ${productStatusName[v.status]}`,
      );
    }
    if (changed.length) {
      await log(
        id,
        staff.id,
        "edited",
        `Edited ${changed.map((k) => fieldLabels[k]).join(", ")}`,
      );
    }

    await refreshStorefront(
      [id],
      {
        slugs: [before.slug],
        categoryIds: [before.categoryId],
        brandIds: before.brandId ? [before.brandId] : [],
      },
      before.status !== v.status ||
        before.categoryId !== v.categoryId ||
        before.brandId !== v.brandId,
    );
    refresh();
    return { ok: true, updatedAt: after.updatedAt.toISOString() };
  } catch (e) {
    if (isUniqueClash(e))
      return { fieldErrors: { sku: "Another product already uses this SKU" } };
    throw e;
  }
}

/* --------------------------------------------------------------- status */

export async function setProductStatus(id: string, status: string) {
  const staff = await requireStaff();
  const to = productStatuses.find((s) => s === status);
  if (!to) return { error: "Invalid status." };
  const before = await prisma.product.findUnique({
    where: { id },
    select: { status: true, priceMode: true, price: true },
  });
  if (!before) return { error: "This product no longer exists." };
  if (before.status === to) return { ok: true };
  if (to === "ACTIVE" && before.priceMode === "FIXED" && !before.price) {
    return {
      error: "Add a price (or choose “Price on request”) before publishing.",
    };
  }
  await prisma.product.update({ where: { id }, data: { status: to } });
  await log(
    id,
    staff.id,
    "status",
    `${productStatusName[before.status]} → ${productStatusName[to]}`,
  );
  await refreshStorefront([id], {}, true);
  refresh();
  return { ok: true };
}

/* ------------------------------------------------------------ duplicate */

export async function duplicateProduct(id: string) {
  const staff = await requireStaff();
  const p = await prisma.product.findUnique({
    where: { id },
    include: { images: { orderBy: { sortOrder: "asc" } } },
  });
  if (!p) return { error: "This product no longer exists." };

  const {
    id: _id,
    createdAt: _c,
    updatedAt: _u,
    images,
    sourceRef: _s,
    ...rest
  } = p;
  const copy = await prisma.product.create({
    data: {
      ...rest,
      specs: rest.specs ?? [],
      documents: rest.documents ?? [],
      name: `${p.name} (copy)`,
      slug: await uniqueSlug(`${p.slug}-copy`),
      sku: null,
      status: "DRAFT",
      isFeatured: false,
      // Same photos, but the copy doesn't own the files: deleting them here won't remove
      // them from the original product
      images: {
        create: images.map((img) => ({
          url: img.url,
          alt: img.alt,
          sortOrder: img.sortOrder,
        })),
      },
    },
    select: { id: true },
  });
  await log(copy.id, staff.id, "created", `Duplicated from ${p.name}`);
  redirect(`/admin/products/${copy.id}?saved=1`);
}

/* --------------------------------------------------------------- delete */

/** Admins only. Orders and quotations keep their own copy of the product name. */
export async function deleteProduct(id: string) {
  await requireAdmin();
  const p = await prisma.product.findUnique({
    where: { id },
    select: {
      slug: true,
      categoryId: true,
      brandId: true,
      images: { select: { publicId: true } },
      _count: { select: { stockChanges: true, serials: true } },
    },
  });
  if (!p) redirect("/admin/products");
  if (p._count.stockChanges || p._count.serials)
    return {
      error:
        "This product has stock records, so it can't be deleted. Archive it instead.",
    };

  await prisma.product.delete({ where: { id } });
  await prisma.activity.deleteMany({
    where: { subjectType: "PRODUCT", subjectId: id },
  });
  const uploaded = p.images.filter((img) => img.publicId);
  for (const img of uploaded) {
    if (img.publicId && !(await sharedFile(img.publicId)))
      await destroyImage(img.publicId);
  }
  if (uploaded[0]?.publicId)
    await removeEmptyProductFolders(uploaded[0].publicId);
  await refreshStorefront(
    [],
    {
      slugs: [p.slug],
      categoryIds: [p.categoryId],
      brandIds: p.brandId ? [p.brandId] : [],
    },
    true,
  );
  redirect("/admin/products?deleted=1");
}

/* --------------------------------------------------------------- images */

/** One upload into sirc/products/{brand}/{product}/. */
export async function getUploadTicket(
  productId: string,
): Promise<UploadTicket | { error: string }> {
  await requireStaff();
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: { slug: true, brand: { select: { slug: true } } },
  });
  if (!product) return { error: "This product no longer exists." };
  return (
    createUploadTicket({
      folder: productFolder(product.brand?.slug ?? null, product.slug),
      name: product.slug,
      tags: [
        "product",
        ...(product.brand ? [`brand-${product.brand.slug}`] : []),
      ],
    }) ?? {
      error:
        "Uploads aren't set up yet. Add the Cloudinary keys to the environment.",
    }
  );
}

const MAX_IMAGES = 12;

/** Saves an uploaded (or linked) photo against the product. */
export async function addProductImage(
  productId: string,
  image: { url: string; publicId?: string },
) {
  const staff = await requireStaff();
  const url = image.url.trim();
  const uploaded = Boolean(image.publicId);
  if (uploaded) {
    // Only accept files from our own account, inside the products folder
    if (
      !isOwnCloudinaryUrl(url) ||
      !image.publicId?.startsWith(`${UPLOAD_FOLDERS.products}/`)
    ) {
      return { error: "That upload could not be verified." };
    }
  } else if (!/^https:\/\/\S+$/.test(url) || url.length > 1000) {
    return { error: "Image links must start with https://" };
  }

  const count = await prisma.productImage.count({ where: { productId } });
  if (count >= MAX_IMAGES)
    return { error: `A product can have up to ${MAX_IMAGES} photos.` };
  const product = await prisma.product.findUnique({
    where: { id: productId },
    select: { name: true },
  });
  if (!product) return { error: "This product no longer exists." };

  await prisma.productImage.create({
    data: {
      productId,
      url,
      publicId: image.publicId ?? null,
      alt: product.name,
      sortOrder: count,
    },
  });
  await log(
    productId,
    staff.id,
    "image",
    uploaded ? "Uploaded a photo" : "Added a photo link",
  );
  await refreshStorefront([productId]);
  refresh();
  return { ok: true };
}

/** Staff may delete photos (not products). */
export async function deleteProductImage(imageId: string) {
  const staff = await requireStaff();
  const img = await prisma.productImage.findUnique({
    where: { id: imageId },
    select: { productId: true, publicId: true },
  });
  if (!img) return { ok: true };
  await prisma.productImage.delete({ where: { id: imageId } });
  if (img.publicId && !(await sharedFile(img.publicId))) {
    await destroyImage(img.publicId);
    // That was the product's last uploaded photo: tidy away its empty folder
    const left = await prisma.productImage.count({
      where: { productId: img.productId, publicId: { not: null } },
    });
    if (!left) await removeEmptyProductFolders(img.publicId);
  }

  // Close the gap in the order
  const rest = await prisma.productImage.findMany({
    where: { productId: img.productId },
    orderBy: { sortOrder: "asc" },
    select: { id: true },
  });
  await prisma.$transaction(
    rest.map((r, i) =>
      prisma.productImage.update({
        where: { id: r.id },
        data: { sortOrder: i },
      }),
    ),
  );
  await log(img.productId, staff.id, "image", "Deleted a photo");
  await refreshStorefront([img.productId]);
  refresh();
  return { ok: true };
}

/** Saves photo order (first = main photo) and alt texts. */
export async function updateProductImages(
  productId: string,
  images: { id: string; alt: string }[],
) {
  const staff = await requireStaff();
  const existing = await prisma.productImage.findMany({
    where: { productId },
    select: { id: true },
  });
  const ids = new Set(existing.map((e) => e.id));
  if (images.length !== ids.size || images.some((i) => !ids.has(i.id))) {
    return { error: "The photos changed in the meantime. Reload the page." };
  }
  await prisma.$transaction(
    images.map((img, i) =>
      prisma.productImage.update({
        where: { id: img.id },
        data: { sortOrder: i, alt: img.alt.trim().slice(0, 200) || null },
      }),
    ),
  );
  await log(
    productId,
    staff.id,
    "image",
    "Reordered photos or edited descriptions",
  );
  await refreshStorefront([productId]);
  refresh();
  return { ok: true };
}

/** A duplicated product can point at the same file; only delete it when unused. */
async function sharedFile(publicId: string) {
  const urlPart = `/${publicId}`;
  return (
    (await prisma.productImage.count({
      where: { url: { contains: urlPart } },
    })) > 0
  );
}
