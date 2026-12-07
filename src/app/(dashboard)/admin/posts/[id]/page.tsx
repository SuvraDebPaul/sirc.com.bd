// src/app/(dashboard)/admin/posts/[id]/page.tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { PostForm } from "@/components/admin/post-form";
import { PageHeader } from "@/components/admin/ui";
import { getPostForEdit, postCategories } from "@/lib/admin/posts";
import { requireStaff } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Edit article" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function EditPostPage(props: Props) {
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        section="/admin/posts/x"
        back={{ href: "/admin/posts", label: "Blog" }}
        title="Edit article"
      />
      <Suspense fallback={<AdminPageSkeleton />}>
        <EditPostView {...props} />
      </Suspense>
    </div>
  );
}

async function EditPostView({ params, searchParams }: Props) {
  const [{ id }, sp, me] = await Promise.all([
    params,
    searchParams,
    requireStaff(),
  ]);
  if (!UUID.test(id)) notFound();
  const [post, categories] = await Promise.all([
    getPostForEdit(id),
    postCategories(),
  ]);
  if (!post) notFound();
  return (
    // Keyed by id only: remounting after each save would drop the "Saved" message
    <PostForm
      key={post.id}
      post={post}
      categories={categories}
      canDelete={me.role === "ADMIN"}
      created={sp.created === "1"}
    />
  );
}
