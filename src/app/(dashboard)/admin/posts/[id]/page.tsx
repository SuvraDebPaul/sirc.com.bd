// src/app/(dashboard)/admin/posts/[id]/page.tsx

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { EditContent } from "@/components/admin/website/edit-content";
import { PostForm } from "@/components/admin/website/post-form";
import { deletePost } from "@/lib/admin/website/post-actions";
import { getPostForEdit, postCategories } from "@/lib/admin/website/posts";
import { requireStaff } from "@/lib/auth/session";
import { UUID } from "@/lib/search-params";

export const metadata: Metadata = { title: "Edit article" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function EditPostPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
      <EditPostView {...props} />
    </Suspense>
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
    <EditContent
      list={{ href: "/admin/posts", label: "Blog" }}
      noun="article"
      item={{ ...post, name: post.title }}
      site={`/blog/${post.slug}`}
      created={sp.created === "1"}
      live="It's on the blog now."
      onDelete={
        me.role === "ADMIN" ? deletePost.bind(null, id, false) : undefined
      }
      warning={<>the photos uploaded into it. It can&apos;t be undone.</>}
    >
      <PostForm key={post.id} post={post} categories={categories} />
    </EditContent>
  );
}
