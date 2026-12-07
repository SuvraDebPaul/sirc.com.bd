// src/app/(dashboard)/admin/posts/page.tsx
import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import {
  EmptyState,
  PageHeader,
  Pill,
  SearchBox,
  StatusTabs,
  TableFrame,
} from "@/components/admin/ui";
import { formatDateTime } from "@/lib/admin/format";
import { listPosts, POST_STATUSES, postStatusName } from "@/lib/admin/posts";

export const metadata: Metadata = { title: "Blog" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function PostsPage(props: Props) {
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Blog"
        description="Articles on /blog. Drafts stay hidden until you publish them."
        actions={
          <Link
            href="/admin/posts/new"
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="size-4" aria-hidden="true" />
            New article
          </Link>
        }
      />
      <Suspense fallback={<AdminPageSkeleton />}>
        <PostsView {...props} />
      </Suspense>
    </div>
  );
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

async function PostsView({ searchParams }: Props) {
  const sp = await searchParams;
  const status = POST_STATUSES.find((s) => s === one(sp.status));
  const q = one(sp.q)?.trim() || undefined;
  const { rows, counts } = await listPosts({ status, q });

  return (
    <>
      {sp.deleted === "1" ? (
        <p className="mb-4 rounded-lg border border-emerald-600/20 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          Article deleted.
        </p>
      ) : null}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <StatusTabs
          base="/admin/posts"
          statuses={POST_STATUSES}
          names={postStatusName}
          counts={counts}
          current={status}
          q={q}
        />
        <SearchBox
          action="/admin/posts"
          q={q}
          status={status}
          placeholder="Search title, category or tag"
        />
      </div>
      {rows.length === 0 ? (
        <EmptyState
          title={q ? `No articles match “${q}”` : "No articles yet"}
          text={q ? undefined : "Write the first one with New article."}
        />
      ) : (
        <TableFrame>
          <thead>
            <tr>
              <th scope="col">Article</th>
              <th scope="col">Status</th>
              <th scope="col">Date shown</th>
              <th scope="col" className="text-right">
                Last saved
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.id} className="relative">
                <td>
                  <Link
                    href={`/admin/posts/${p.id}`}
                    className="font-medium after:absolute after:inset-0 hover:text-primary"
                  >
                    {p.title}
                  </Link>
                  <span className="block text-xs text-muted-foreground">
                    {p.category} · {p.readMinutes} min read · /blog/{p.slug}
                  </span>
                </td>
                <td>
                  <Pill tone={p.status === "PUBLISHED" ? "green" : "amber"}>
                    {postStatusName[p.status]}
                  </Pill>
                </td>
                <td className="whitespace-nowrap tabular-nums">
                  {p.publishedAt
                    ? p.publishedAt.toLocaleDateString("en-GB", {
                        dateStyle: "medium",
                        timeZone: "Asia/Dhaka",
                      })
                    : "—"}
                </td>
                <td className="text-right whitespace-nowrap tabular-nums text-muted-foreground">
                  {formatDateTime(p.updatedAt)}
                </td>
              </tr>
            ))}
          </tbody>
        </TableFrame>
      )}
    </>
  );
}
