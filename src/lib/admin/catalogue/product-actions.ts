// src/lib/admin/catalogue/product-actions.ts
// Create, edit, publish, duplicate and delete products, and manage their photos.
//
// Permissions (see the staff rules): staff can add and edit products and add or delete
// photos; only admins can delete a product. Every action checks this itself.
"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { toSlug } from "@/config/site";
import {
  productStatuses,
  productStatusName,
  stockStatuses,
  stockStatusName,
} from "@/lib/admin/shared/labels";
import { requireAdmin, requireStaff } from "@/lib/auth/session";
import {
  changedFields,
  fieldErrorsOf,
  productData,
  readProductForm,
} from "@/lib/catalog/product-input";
import { isUniqueClash } from "@/lib/forms/request-info";
import { TO_FIX } from "@/lib/forms/to-fix";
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
import { logProduct, uniqueSlug } from "./product-save";
import { onWebsite, refreshProducts } from "./storefront";

export type ProductFormState = {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  /** New updatedAt after a save, so the next save's conflict check uses it. */
  updatedAt?: string;
};

/* ----------------------------------------------------------------- save */

export async function saveProduct(
  _prev: ProductFormState,
  formData: FormData,
): Promise<ProductFormState> {
  const staff = await requireStaff();
  const id = String(formData.get("id") ?? "") || null;
  const parsed = readProductForm(formData);
  if (!parsed.success) {
    return {
      error: TO_FIX,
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
    return {
      error: TO_FIX,
      fieldErrors: { categoryId: "This category no longer exists" },
    };
  if (v.brandId && !brand)
    return {
      error: TO_FIX,
      fieldErrors: { brandId: "This brand no longer exists" },
    };

  try {
    if (!id) {
      const slug = await uniqueSlug(v.slug || toSlug(`${v.name}`));
      const created = await prisma.product.create({
        data: productData(v, slug),
        select: { id: true },
      });
      await logProduct(
        created.id,
        staff.id,
        "created",
        `Created as ${productStatusName[v.status].toLowerCase()}`,
      );
      await refreshProducts([], [created.id]);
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
    const data = productData(v, slug);
    const shown = await onWebsite([id]);
    const after = await prisma.product.update({
      where: { id },
      data,
      select: { updatedAt: true },
    });

    const changed = changedFields(before, data);
    if (before.status !== v.status) {
      await logProduct(
        id,
        staff.id,
        "status",
        `${productStatusName[before.status]} → ${productStatusName[v.status]}`,
      );
    }
    if (changed.length) {
      await logProduct(id, staff.id, "edited", `Edited ${changed.join(", ")}`);
    }

    // Saved without a change: nothing to refresh
    if (changed.length || before.status !== v.status)
      await refreshProducts(shown, [id]);
    refresh();
    return { ok: true, updatedAt: after.updatedAt.toISOString() };
  } catch (e) {
    if (isUniqueClash(e))
      return {
        error: TO_FIX,
        fieldErrors: { sku: "Another product already uses this SKU" },
      };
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
  const shown = await onWebsite([id]);
  await prisma.product.update({ where: { id }, data: { status: to } });
  await logProduct(
    id,
    staff.id,
    "status",
    `${productStatusName[before.status]} → ${productStatusName[to]}`,
  );
  await refreshProducts(shown, [id]);
  refresh();
  return { ok: true };
}

/** What the website says about its availability. */
export async function setProductStock(id: string, stock: string) {
  const staff = await requireStaff();
  const to = stockStatuses.find((s) => s === stock);
  if (!to) return { error: "Invalid availability." };
  const before = await prisma.product.findUnique({
    where: { id },
    select: { stockStatus: true },
  });
  if (!before) return { error: "This product no longer exists." };
  if (before.stockStatus === to) return { ok: true };
  const shown = await onWebsite([id]);
  await prisma.product.update({ where: { id }, data: { stockStatus: to } });
  await logProduct(
    id,
    staff.id,
    "edited",
    `Stock: ${stockStatusName[before.stockStatus]} → ${stockStatusName[to]}`,
  );
  await refreshProducts(shown, [id]);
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
  await logProduct(copy.id, staff.id, "created", `Duplicated from ${p.name}`);
  redirect(`/admin/products/${copy.id}?saved=1`);
}

/* --------------------------------------------------------------- delete */

/** Admins only. Orders and quotations keep their own copy of the product name. */
export async function deleteProduct(id: string) {
  await requireAdmin();
  const p = await prisma.product.findUnique({
    where: { id },
    select: {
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

  const shown = await onWebsite([id]);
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
  await refreshProducts(shown, []);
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

  const shown = await onWebsite([productId]);
  await prisma.productImage.create({
    data: {
      productId,
      url,
      publicId: image.publicId ?? null,
      alt: product.name,
      sortOrder: count,
    },
  });
  await logProduct(
    productId,
    staff.id,
    "image",
    uploaded ? "Uploaded a photo" : "Added a photo link",
  );
  await refreshProducts(shown, [productId]);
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
  const shown = await onWebsite([img.productId]);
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
  await logProduct(img.productId, staff.id, "image", "Deleted a photo");
  await refreshProducts(shown, [img.productId]);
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
  const shown = await onWebsite([productId]);
  await prisma.$transaction(
    images.map((img, i) =>
      prisma.productImage.update({
        where: { id: img.id },
        data: { sortOrder: i, alt: img.alt.trim().slice(0, 200) || null },
      }),
    ),
  );
  await logProduct(
    productId,
    staff.id,
    "image",
    "Reordered photos or edited descriptions",
  );
  await refreshProducts(shown, [productId]);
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
