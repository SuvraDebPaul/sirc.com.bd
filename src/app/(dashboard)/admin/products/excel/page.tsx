// src/app/(dashboard)/admin/products/excel/page.tsx
import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { ProductImport } from "@/components/admin/product-import";
import { PageHeader } from "@/components/admin/ui";
import { countProducts } from "@/lib/admin/products";

export const metadata: Metadata = { title: "Products in Excel" };

export default function ProductsInExcelPage() {
  // The session is read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
      <ProductsInExcelView />
    </Suspense>
  );
}

async function ProductsInExcelView() {
  const total = await countProducts();
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={{ href: "/admin/products", label: "Products" }}
        title="Products in Excel"
        description="Export your products, change many at once in Excel, and import the file again."
      />
      <ProductImport total={total} />
    </div>
  );
}
