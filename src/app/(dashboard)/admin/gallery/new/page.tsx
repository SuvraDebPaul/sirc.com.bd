// src/app/(dashboard)/admin/gallery/new/page.tsx
import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { PageHeader } from "@/components/admin/shared/page/page-header";
import { GalleryForm } from "@/components/admin/website/gallery-form";
import { requireStaff } from "@/lib/auth/session";

export const metadata: Metadata = { title: "New album" };

export default function NewAlbumPage() {
  // The session is read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
      <NewAlbumView />
    </Suspense>
  );
}

async function NewAlbumView() {
  await requireStaff();
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={{ href: "/admin/gallery", label: "Gallery" }}
        title="New album"
      />
      <GalleryForm />
    </div>
  );
}
