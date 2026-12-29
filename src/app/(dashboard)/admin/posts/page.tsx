// src/app/(dashboard)/admin/posts/page.tsx
import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import {
  FigureBox,
  FigureLink,
} from "@/components/admin/shared/lists/figure-cards";
import { ContentLines } from "@/components/admin/website/content-lines";
import { listPosts } from "@/lib/admin/website/posts";
import { plural } from "@/lib/catalog/format";
import { formatDhakaDay } from "@/lib/dates";

export const metadata: Metadata = { title: "Blog" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function PostsPage(props: Props) {
  // The session is read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton cards />}>
      <PostsView {...props} />
    </Suspense>
  );
}

async function PostsView({ searchParams }: Props) {
  const [{ me, rows }, sp] = await Promise.all([listPosts(), searchParams]);
  const on = rows.filter((p) => p.status === "PUBLISHED");
  const newest = on[0];
  return (
    <div className="mx-auto max-w-[88rem]">
      {/* The top bar shows the page name */}
      <h1 className="sr-only">Blog</h1>
      <ContentLines
        kind="posts"
        canDelete={me.role === "ADMIN"}
        deleted={sp.deleted === "1"}
        what={`${on.length === 1 ? "article" : "articles"}, ${plural(new Set(on.map((p) => p.category)).size, "category", "categories")}`}
        lead={
          newest?.publishedAt ? (
            <FigureLink
              href={`/admin/posts/${newest.id}`}
              label="Newest article"
              value={formatDhakaDay(newest.publishedAt)}
            >
              <span className="line-clamp-1">{newest.title}</span>
            </FigureLink>
          ) : (
            <FigureBox label="Newest article" value="None yet" empty>
              Nothing on the website
            </FigureBox>
          )
        }
        rows={rows.map((p) => ({
          id: p.id,
          name: p.title,
          path: `/blog/${p.slug}`,
          published: p.status === "PUBLISHED",
          cover: p.coverImage,
          detail: `${p.category} · ${p.readMinutes} min read`,
          words: [p.category, ...p.tags],
          category: p.category,
          missing: p.gaps.map((g) => g.label),
          when:
            p.status === "PUBLISHED" && p.publishedAt
              ? formatDhakaDay(p.publishedAt)
              : `Saved ${formatDhakaDay(p.updatedAt)}`,
        }))}
      />
    </div>
  );
}
