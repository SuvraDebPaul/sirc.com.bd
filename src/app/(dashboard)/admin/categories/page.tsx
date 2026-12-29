// src/app/(dashboard)/admin/categories/page.tsx
import type { Metadata } from "next";
import { Suspense } from "react";
import { CategoryList } from "@/components/admin/catalogue/category-list";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { listCategoryTree } from "@/lib/admin/catalogue/taxonomy";

export const metadata: Metadata = { title: "Categories" };

export default function CategoriesPage() {
  // The session is read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton cards />}>
      <CategoriesView />
    </Suspense>
  );
}

async function CategoriesView() {
  const { me, tree } = await listCategoryTree();
  return (
    <div className="mx-auto max-w-[88rem]">
      {/* The top bar shows the page name */}
      <h1 className="sr-only">Categories</h1>
      <CategoryList tree={tree} canDelete={me.role === "ADMIN"} />
    </div>
  );
}
