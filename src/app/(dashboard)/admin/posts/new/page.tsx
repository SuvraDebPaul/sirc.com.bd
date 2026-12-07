// src/app/(dashboard)/admin/posts/new/page.tsx
import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { PostForm } from "@/components/admin/post-form";
import { PageHeader } from "@/components/admin/ui";
import { postCategories } from "@/lib/admin/posts";
import { requireStaff } from "@/lib/auth/session";

export const metadata: Metadata = { title: "New article" };

export default function NewPostPage() {
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        section="/admin/posts/new"
        back={{ href: "/admin/posts", label: "Blog" }}
        title="New article"
      />
      <Suspense fallback={<AdminPageSkeleton />}>
        <NewPostView />
      </Suspense>
    </div>
  );
}

async function NewPostView() {
  const me = await requireStaff();
  const categories = await postCategories();
  return <PostForm categories={categories} canDelete={me.role === "ADMIN"} />;
}
