// src/app/(dashboard)/admin/products/[id]/page.tsx
import { Boxes, ImageOff } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ImageManager } from "@/components/admin/image-manager";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import {
  ProductActions,
  ProductForm,
  type ProductFormValues,
} from "@/components/admin/product-form";
import { btn, successNotice } from "@/components/admin/styles";
import { Thumb } from "@/components/admin/thumb";
import { Timeline } from "@/components/admin/timeline";
import { PageHeader, Panel, Pill, StatusBadge } from "@/components/admin/ui";
import { formatDateTime } from "@/lib/admin/format";
import { productStatusName } from "@/lib/admin/labels";
import {
  getProductForEdit,
  getProductOptions,
  type ProductForEdit,
} from "@/lib/admin/products";
import { getActivities } from "@/lib/admin/queries";
import { productStock } from "@/lib/admin/stock";
import { getCurrentStaff } from "@/lib/auth/session";
import { cloudinaryConfigured } from "@/lib/images/cloudinary";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const metadata: Metadata = { title: "Edit product" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** JSON columns hold whatever was imported: keep only well-formed rows. */
const rowsOf = <K extends string>(raw: unknown, keys: readonly [K, K]) =>
  Array.isArray(raw)
    ? raw.flatMap((r) =>
        r && typeof r === "object"
          ? [
              Object.fromEntries(
                keys.map((k) => [
                  k,
                  String((r as Record<string, unknown>)[k] ?? ""),
                ]),
              ) as Record<K, string>,
            ]
          : [],
      )
    : [];

const toFormValues = (p: ProductForEdit): ProductFormValues => ({
  id: p.id,
  name: p.name,
  slug: p.slug,
  model: p.model,
  sku: p.sku,
  summary: p.summary,
  description: p.description,
  categoryId: p.categoryId,
  brandId: p.brandId,
  status: p.status,
  priceMode: p.priceMode,
  price: p.price,
  compareAtPrice: p.compareAtPrice,
  stockStatus: p.stockStatus,
  stockQty: p.stockQty,
  warrantyMonths: p.warrantyMonths,
  countryOfOrigin: p.countryOfOrigin,
  isFeatured: p.isFeatured,
  features: p.features,
  includes: p.includes,
  accessories: p.accessories,
  specs: rowsOf(p.specs, ["label", "value"]),
  documents: rowsOf(p.documents, ["title", "url"]),
  updatedAt: p.updatedAt.toISOString(),
});

export default function EditProductPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <EditProductView {...props} />
    </Suspense>
  );
}

async function EditProductView({ params, searchParams }: Props) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const [product, stock, options, activities, staff, sp] = await Promise.all([
    getProductForEdit(id),
    productStock(id),
    getProductOptions(),
    getActivities("PRODUCT", id),
    getCurrentStaff(),
    searchParams,
  ]);
  if (!product) notFound();

  const usedIn = product._count.orderItems + product._count.quoteItems;
  const loggedCreate = activities.some((a) => a.action === "created");
  const brand = options.brands.find((b) => b.id === product.brandId)?.name;
  const category = options.categories
    .flatMap((c) => [
      { id: c.id, name: c.name },
      ...c.children.map((s) => ({ id: s.id, name: `${c.name} › ${s.name}` })),
    ])
    .find((c) => c.id === product.categoryId)?.name;
  const cover = product.images[0];
  const meta = [
    brand,
    category,
    product.model ? `Model ${product.model}` : null,
    product.sku ? `SKU ${product.sku}` : null,
  ].filter(Boolean);

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        section="/admin/products/x"
        back={{ href: "/admin/products", label: "Products" }}
        media={
          <span className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-2xl border bg-white shadow-xs">
            {cover ? (
              <Thumb
                src={cover.url}
                alt=""
                width={128}
                className="size-full object-contain p-1.5"
              />
            ) : (
              <ImageOff
                className="size-6 text-muted-foreground/60"
                aria-hidden="true"
              />
            )}
          </span>
        }
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span className="min-w-0 break-words">{product.name}</span>
            <StatusBadge
              status={product.status}
              label={productStatusName[product.status]}
            />
            {product.isFeatured ? <Pill tone="violet">Recommended</Pill> : null}
          </span>
        }
        description={
          <>
            {meta.length ? (
              <span className="block truncate font-medium text-foreground/80">
                {meta.join(" · ")}
              </span>
            ) : null}
            <span className="block text-xs">
              Last saved {formatDateTime(product.updatedAt)}
              {usedIn
                ? ` · in ${usedIn} order${usedIn === 1 ? "" : "s"} or quotation${usedIn === 1 ? "" : "s"}`
                : ""}
            </span>
          </>
        }
        actions={
          <>
            <Link href={`/admin/stock/${product.id}`} className={btn}>
              <Boxes className="size-4" aria-hidden="true" />
              {stock.counted ? `${stock.onHand} in stock` : "Enter stock"}
            </Link>
            <ProductActions
              id={product.id}
              name={product.name}
              href={
                product.status === "ACTIVE" ? `/product/${product.slug}` : null
              }
              canDelete={staff?.role === "ADMIN"}
              usedIn={usedIn}
              photos={product.images.length}
            />
          </>
        }
      />

      {sp.saved === "1" ? (
        <p className={successNotice}>
          Product saved.
          {product.images.length ? "" : " Now add some photos."}
        </p>
      ) : null}

      <ProductForm
        // A fresh form after someone else's save or a duplicate, not stale inputs
        key={product.id}
        product={toFormValues(product)}
        options={options}
        photoCount={product.images.length}
        photos={
          <ImageManager
            key={product.images.map((i) => `${i.id}:${i.alt ?? ""}`).join("|")}
            productId={product.id}
            images={product.images}
            uploadsEnabled={cloudinaryConfigured()}
          />
        }
      />

      <Panel title="History" className="mt-6">
        <Timeline
          entries={activities}
          created={
            loggedCreate
              ? undefined
              : {
                  at: product.createdAt,
                  label: "Imported into the catalogue",
                  by: "Catalogue",
                }
          }
        />
      </Panel>
    </div>
  );
}
