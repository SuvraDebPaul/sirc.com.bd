// src/app/(dashboard)/admin/gallery/[id]/page.tsx

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { EditContent } from "@/components/admin/website/edit-content";
import { GalleryForm } from "@/components/admin/website/gallery-form";
import { getAlbumForEdit } from "@/lib/admin/website/gallery";
import { deleteAlbum } from "@/lib/admin/website/gallery-actions";
import { requireStaff } from "@/lib/auth/session";
import { plural } from "@/lib/catalog/format";
import { UUID } from "@/lib/search-params";

export const metadata: Metadata = { title: "Edit album" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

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
  return (
    <EditContent
      list={{ href: "/admin/gallery", label: "Gallery" }}
      noun="album"
      item={{ ...album, name: album.title }}
      site={`/gallery#${album.slug}`}
      created={sp.created === "1"}
      live="It's in the gallery now."
      onDelete={
        me.role === "ADMIN" ? deleteAlbum.bind(null, id, false) : undefined
      }
      warning={
        <>
          its {plural(album.photos.length, "photo")}. It can&apos;t be undone.
        </>
      }
    >
      <GalleryForm key={album.id} album={album} />
    </EditContent>
  );
}
