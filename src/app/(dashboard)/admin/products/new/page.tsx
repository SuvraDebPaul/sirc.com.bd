// src/app/(dashboard)/admin/products/new/page.tsx
import type { Metadata } from "next";
import { Suspense } from "react";
import { ProductForm } from "@/components/admin/catalogue/product-form";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { PageHeader } from "@/components/admin/shared/page/page-header";
import { getProductOptions } from "@/lib/admin/catalogue/products";
import { getSalesSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Add product" };

export default function NewProductPage() {
  // The session is read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
      <NewProductView />
    </Suspense>
  );
}

async function NewProductView() {
  const [options, { warrantyMonths }] = await Promise.all([
    getProductOptions(),
    getSalesSettings(),
  ]);
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={{ href: "/admin/products", label: "Products" }}
        title="Add product"
        description="Only the name and the category are needed. The rest can be filled in later."
      />
      <ProductForm options={options} warrantyMonths={warrantyMonths} />
    </div>
  );
}
