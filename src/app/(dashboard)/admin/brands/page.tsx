// src/app/(dashboard)/admin/brands/page.tsx
import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { BrandManager } from "@/components/admin/taxonomy-managers";
import { PageHeader } from "@/components/admin/ui";
import { listBrands } from "@/lib/admin/taxonomy";

export const metadata: Metadata = { title: "Brands" };

export default function BrandsPage() {
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        section="/admin/brands"
        title="Brands"
        description="Manufacturers. Each has its own page on the website."
      />
      {/* The session is read inside <Suspense> so navigation stays instant */}
      <Suspense fallback={<AdminPageSkeleton />}>
        <BrandsView />
      </Suspense>
    </div>
  );
}

async function BrandsView() {
  const { me, rows } = await listBrands();
  return <BrandManager rows={rows} canDelete={me.role === "ADMIN"} />;
}
