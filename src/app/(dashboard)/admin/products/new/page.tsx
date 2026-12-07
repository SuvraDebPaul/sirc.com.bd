// src/app/(dashboard)/admin/products/new/page.tsx
import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { ProductForm } from "@/components/admin/product-form";
import { PageHeader } from "@/components/admin/ui";
import { getProductOptions } from "@/lib/admin/products";

export const metadata: Metadata = { title: "Add product" };

export default function NewProductPage() {
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        section="/admin/products/new"
        back={{ href: "/admin/products", label: "Products" }}
        title="Add product"
        description="Saved as a draft unless you choose Published. Add photos after the first save."
      />
      {/* The session is checked inside <Suspense> so navigation stays instant */}
      <Suspense fallback={<AdminPageSkeleton />}>
        <NewProductView />
      </Suspense>
    </div>
  );
}

async function NewProductView() {
  const options = await getProductOptions();
  return <ProductForm options={options} />;
}
