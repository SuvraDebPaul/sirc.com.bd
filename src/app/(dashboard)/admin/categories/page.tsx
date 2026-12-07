// src/app/(dashboard)/admin/categories/page.tsx
import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { CategoryManager } from "@/components/admin/taxonomy-managers";
import { PageHeader } from "@/components/admin/ui";
import { listCategoryTree } from "@/lib/admin/taxonomy";

export const metadata: Metadata = { title: "Categories" };

export default function CategoriesPage() {
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        section="/admin/categories"
        title="Categories"
        description="Categories and their sub-categories. Every product sits in one of them."
      />
      {/* The session is read inside <Suspense> so navigation stays instant */}
      <Suspense fallback={<AdminPageSkeleton />}>
        <CategoriesView />
      </Suspense>
    </div>
  );
}

async function CategoriesView() {
  const { me, tree } = await listCategoryTree();
  return <CategoryManager tree={tree} canDelete={me.role === "ADMIN"} />;
}
