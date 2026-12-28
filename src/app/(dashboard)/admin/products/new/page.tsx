// src/app/(dashboard)/admin/products/new/page.tsx
import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { ProductForm } from "@/components/admin/product-form";
import { PageHeader } from "@/components/admin/ui";
import { getProductOptions } from "@/lib/admin/products";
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
