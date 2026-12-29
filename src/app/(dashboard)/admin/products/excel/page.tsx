// src/app/(dashboard)/admin/products/excel/page.tsx
import type { Metadata } from "next";
import { Suspense } from "react";
import { ProductImport } from "@/components/admin/catalogue/product-import";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { PageHeader } from "@/components/admin/shared/page/page-header";
import { countProducts } from "@/lib/admin/catalogue/products";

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
