// src/app/(dashboard)/admin/gallery/[id]/page.tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { GalleryForm } from "@/components/admin/gallery-form";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { PageHeader } from "@/components/admin/ui";
import { getAlbumForEdit } from "@/lib/admin/gallery";
import { requireStaff } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Edit album" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function EditAlbumPage(props: Props) {
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        section="/admin/gallery/x"
        back={{ href: "/admin/gallery", label: "Gallery" }}
        title="Edit album"
      />
      <Suspense fallback={<AdminPageSkeleton />}>
        <EditAlbumView {...props} />
      </Suspense>
    </div>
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
    // Keyed by id only: remounting after each save would drop the "Saved" message
    <GalleryForm
      key={album.id}
      album={album}
      canDelete={me.role === "ADMIN"}
      created={sp.created === "1"}
    />
  );
}
