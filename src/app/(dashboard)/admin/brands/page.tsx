// src/app/(dashboard)/admin/brands/page.tsx
import type { Metadata } from "next";
import { Suspense } from "react";
import { BrandList } from "@/components/admin/catalogue/brand-list";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { listBrands } from "@/lib/admin/catalogue/taxonomy";

export const metadata: Metadata = { title: "Brands" };

export default function BrandsPage() {
  // The session is read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton cards />}>
      <BrandsView />
    </Suspense>
  );
}

async function BrandsView() {
  const { me, rows, unbranded } = await listBrands();
  return (
    <div className="mx-auto max-w-[88rem]">
      {/* The top bar shows the page name */}
      <h1 className="sr-only">Brands</h1>
      <BrandList
        rows={rows}
        unbranded={unbranded}
        canDelete={me.role === "ADMIN"}
      />
    </div>
  );
}
