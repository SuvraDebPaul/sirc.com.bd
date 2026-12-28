// src/app/(dashboard)/admin/posts/[id]/page.tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ContentTitle, ContentTools } from "@/components/admin/content-tools";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { PostForm } from "@/components/admin/post-form";
import { successNotice } from "@/components/admin/styles";
import { PageHeader } from "@/components/admin/ui";
import { formatDateTime } from "@/lib/admin/format";
import { deletePost } from "@/lib/admin/post-actions";
import { getPostForEdit, postCategories } from "@/lib/admin/posts";
import { requireStaff } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Edit article" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
  const published = post.status === "PUBLISHED";
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={{ href: "/admin/posts", label: "Blog" }}
        title={<ContentTitle published={published}>{post.title}</ContentTitle>}
        description={`Last saved ${formatDateTime(post.updatedAt)}`}
        actions={
          <ContentTools
            noun="article"
            site={published ? `/blog/${post.slug}` : undefined}
            onDelete={
              me.role === "ADMIN" ? deletePost.bind(null, id, false) : undefined
            }
          >
            <p>
              This permanently deletes <strong>{post.title}</strong> and the
              photos uploaded into it. It can&apos;t be undone.
            </p>
          </ContentTools>
        }
      />
      {sp.created === "1" ? (
        <p className={successNotice}>
          {published
            ? "Published. It's on the blog now."
            : "Saved as a draft. Publish it when it's ready."}
        </p>
      ) : null}
      {/* Keyed by id only: remounting after each save would drop what the card says */}
      <PostForm key={post.id} post={post} categories={categories} />
    </div>
  );
}
