// src/app/(dashboard)/admin/gallery/[id]/page.tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ContentTitle, ContentTools } from "@/components/admin/content-tools";
import { GalleryForm } from "@/components/admin/gallery-form";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { successNotice } from "@/components/admin/styles";
import { PageHeader } from "@/components/admin/ui";
import { formatDateTime } from "@/lib/admin/format";
import { getAlbumForEdit } from "@/lib/admin/gallery";
import { deleteAlbum } from "@/lib/admin/gallery-actions";
import { requireStaff } from "@/lib/auth/session";
import { plural } from "@/lib/catalog/format";

export const metadata: Metadata = { title: "Edit album" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function EditAlbumPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
      <EditAlbumView {...props} />
    </Suspense>
  );
}

async function EditAlbumView({ params, searchParams }: Props) {
  const [{ id }, sp, me] = await Promise.all([
    params,
    searchParams,
    requireStaff(),
  ]);
  if (!UUID.test(id)) notFound();
  const album = await getAlbumForEdit(id);
  if (!album) notFound();
  const published = album.status === "PUBLISHED";
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={{ href: "/admin/gallery", label: "Gallery" }}
        title={<ContentTitle published={published}>{album.title}</ContentTitle>}
        description={`Last saved ${formatDateTime(album.updatedAt)}`}
        actions={
          <ContentTools
            noun="album"
            site={published ? `/gallery#${album.slug}` : undefined}
            onDelete={
              me.role === "ADMIN"
                ? deleteAlbum.bind(null, id, false)
                : undefined
            }
          >
            <p>
              This permanently deletes <strong>{album.title}</strong> and its{" "}
              {plural(album.photos.length, "photo")}. It can&apos;t be undone.
            </p>
          </ContentTools>
        }
      />
      {sp.created === "1" ? (
        <p className={successNotice}>
          {published
            ? "Published. It's in the gallery now."
            : "Saved as a draft. Publish it when it's ready."}
        </p>
      ) : null}
      {/* Keyed by id only: remounting after each save would drop what the card says */}
      <GalleryForm key={album.id} album={album} />
    </div>
  );
}
