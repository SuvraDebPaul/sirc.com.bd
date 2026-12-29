// src/app/(dashboard)/admin/posts/new/page.tsx
import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { PageHeader } from "@/components/admin/shared/page/page-header";
import { PostForm } from "@/components/admin/website/post-form";
import { postCategories } from "@/lib/admin/website/posts";
import { requireStaff } from "@/lib/auth/session";

export const metadata: Metadata = { title: "New article" };

export default function NewPostPage() {
  // The session is read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
      <NewPostView />
    </Suspense>
  );
}

async function NewPostView() {
  await requireStaff();
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={{ href: "/admin/posts", label: "Blog" }}
        title="New article"
      />
      <PostForm categories={await postCategories()} />
    </div>
  );
}
