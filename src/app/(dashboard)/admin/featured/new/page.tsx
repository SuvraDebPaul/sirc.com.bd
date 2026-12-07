// src/app/(dashboard)/admin/featured/new/page.tsx
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { FeaturedForm } from "@/components/admin/featured-form";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { PageHeader } from "@/components/admin/ui";
import { listFeatured, MAX_SLIDES } from "@/lib/admin/featured";
import { cloudinaryConfigured } from "@/lib/images/cloudinary";

export const metadata: Metadata = { title: "Add slide" };

export default function NewSlidePage() {
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        section="/admin/featured/new"
        back={{ href: "/admin/featured", label: "Home slider" }}
        title="Add slide"
        description="The new slide goes at the end; reorder it from the slider list."
      />
      {/* The session is checked inside <Suspense> so navigation stays instant */}
      <Suspense fallback={<AdminPageSkeleton />}>
        <NewSlideView />
      </Suspense>
    </div>
  );
}

async function NewSlideView() {
  const slides = await listFeatured();
  if (slides.length >= MAX_SLIDES) redirect("/admin/featured");
  return <FeaturedForm uploadsEnabled={cloudinaryConfigured()} />;
}
