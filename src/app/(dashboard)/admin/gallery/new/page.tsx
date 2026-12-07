// src/app/(dashboard)/admin/gallery/new/page.tsx
import type { Metadata } from "next";
import { Suspense } from "react";
import { GalleryForm } from "@/components/admin/gallery-form";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { PageHeader } from "@/components/admin/ui";
import { requireStaff } from "@/lib/auth/session";

export const metadata: Metadata = { title: "New album" };

export default function NewAlbumPage() {
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        section="/admin/gallery/new"
        back={{ href: "/admin/gallery", label: "Gallery" }}
        title="New album"
      />
      <Suspense fallback={<AdminPageSkeleton />}>
        <NewAlbumView />
      </Suspense>
    </div>
  );
}

async function NewAlbumView() {
  const me = await requireStaff();
  return <GalleryForm canDelete={me.role === "ADMIN"} />;
}
