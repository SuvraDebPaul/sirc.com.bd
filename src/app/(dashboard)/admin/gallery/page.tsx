// src/app/(dashboard)/admin/gallery/page.tsx
import { Images, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ContentList } from "@/components/admin/content-list";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { PageHeader } from "@/components/admin/ui";
import { listAlbums } from "@/lib/admin/gallery";
import { POST_STATUSES } from "@/lib/admin/posts";

export const metadata: Metadata = { title: "Gallery" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function GalleryAdminPage(props: Props) {
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Gallery"
        description="Photo albums on /gallery and in the Resources menu, in display order. An album needs at least one photo to be published."
        actions={
          <Link
            href="/admin/gallery/new"
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="size-4" aria-hidden="true" />
            New album
          </Link>
        }
      />
      <Suspense fallback={<AdminPageSkeleton />}>
        <GalleryView {...props} />
      </Suspense>
    </div>
  );
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

async function GalleryView({ searchParams }: Props) {
  const sp = await searchParams;
  const status = POST_STATUSES.find((s) => s === one(sp.status));
  const q = one(sp.q)?.trim() || undefined;
  const { rows, counts } = await listAlbums({ status, q });
  return (
    <ContentList
      kind="gallery"
      noun="album"
      rows={rows.map((a) => ({
        id: a.id,
        name: a.title,
        icon: Images,
        status: a.status,
        meta: `${a.photoCount} photo${a.photoCount === 1 ? "" : "s"} · /gallery#${a.slug}`,
        updatedAt: a.updatedAt,
      }))}
      counts={counts}
      status={status}
      q={q}
      deleted={sp.deleted === "1"}
      searchPlaceholder="Search title or description"
    />
  );
}
