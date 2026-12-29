// src/app/(dashboard)/admin/products/[id]/page.tsx

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ImageManager } from "@/components/admin/catalogue/image-manager";
import { ProductForm } from "@/components/admin/catalogue/product-form";
import { ProductTools } from "@/components/admin/catalogue/product-tools";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { NameTile } from "@/components/admin/shared/lists/list-line";
import { StatusBadge } from "@/components/admin/shared/page/badges";
import { PageHeader } from "@/components/admin/shared/page/page-header";
import { Panel } from "@/components/admin/shared/page/panel";
import { Timeline } from "@/components/admin/shared/page/timeline";
import { successNotice } from "@/components/admin/shared/styles";
import {
  getProductForEdit,
  getProductOptions,
} from "@/lib/admin/catalogue/products";
import { getActivities } from "@/lib/admin/shared/activity";
import { formatDateTime } from "@/lib/admin/shared/format";
import { productStatusName } from "@/lib/admin/shared/labels";
import { productStock } from "@/lib/admin/stock/stock";
import { getCurrentStaff } from "@/lib/auth/session";
import { toFormValues } from "@/lib/catalog/form";
import { shownName } from "@/lib/catalog/naming";
import { cloudinaryConfigured } from "@/lib/images/cloudinary";
import { isCloudinaryUrl } from "@/lib/images/cloudinary-url";
import { UUID } from "@/lib/search-params";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const metadata: Metadata = { title: "Edit product" };

export default function EditProductPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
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

  const name = shownName(
    product.name,
    options.brands.find((b) => b.id === product.brandId)?.name,
    product.model,
  );
  const { quotationItems: quoted, invoiceItems: invoiced } = product._count;
  const images = product.images.map(({ id, url, alt }) => ({ id, url, alt }));

  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={{ href: "/admin/products", label: "Products" }}
        media={
          <NameTile
            name={name}
            image={images[0]?.url}
            className="size-14 border bg-white max-sm:hidden"
          />
        }
        title={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <span className="min-w-0 break-words">{name}</span>
            <StatusBadge
              status={product.status}
              label={productStatusName[product.status]}
            />
          </span>
        }
        description={`Last saved ${formatDateTime(product.updatedAt)}`}
        actions={
          <ProductTools
            id={product.id}
            name={name}
            slug={product.slug}
            status={product.status}
            canDelete={staff?.role === "ADMIN"}
            onPapers={quoted + invoiced > 0}
            photos={images.length}
          />
        }
      />

      {sp.saved === "1" && product.status === "DRAFT" ? (
        <p className={successNotice}>
          Saved as a draft.{" "}
          {images.length
            ? "Publish it when it's ready."
            : "Add photos, then publish it."}
        </p>
      ) : null}

      <ProductForm
        key={product.id}
        product={toFormValues(product)}
        options={options}
        facts={{
          onShelf: stock.counted ? stock.onHand : null,
          quoted,
          invoiced,
          photos: {
            count: images.length,
            own: images.filter((i) => isCloudinaryUrl(i.url)).length,
          },
        }}
        photos={
          <ImageManager
            key={images.map((i) => `${i.id}:${i.alt ?? ""}`).join("|")}
            productId={product.id}
            images={images}
            uploadsEnabled={cloudinaryConfigured()}
          />
        }
      />

      {/* As wide as the form's sections, beside the card */}
      <Panel title="History" className="mt-5 xl:mr-[22.25rem]">
        <Timeline
          entries={activities}
          created={
            activities.some((a) => a.action === "created")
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
