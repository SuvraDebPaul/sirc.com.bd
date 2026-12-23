// src/app/(dashboard)/admin/featured/new/page.tsx
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { FeaturedForm } from "@/components/admin/featured-form";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { PageHeader } from "@/components/admin/ui";
import {
  getSlideLinkOptions,
  listFeatured,
  MAX_SLIDE_MODELS,
  MAX_SLIDES,
} from "@/lib/admin/featured";
import { cloudinaryConfigured } from "@/lib/images/cloudinary";

export const metadata: Metadata = { title: "Add slide" };

export default function NewSlidePage() {
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        section="/admin/featured/new"
        back={{ href: "/admin/featured", label: "Home slider" }}
        title="Add slide"
        description="One product range per slide, e.g. Digital Multimeters, with a group photo and its models. New slides go at the end; reorder them from the slider list."
      />
      {/* The session is checked inside <Suspense> so navigation stays instant */}
      <Suspense fallback={<AdminPageSkeleton />}>
        <NewSlideView />
      </Suspense>
    </div>
  );
}

async function NewSlideView() {
  const [slides, links] = await Promise.all([
    listFeatured(),
    getSlideLinkOptions(),
  ]);
  if (slides.length >= MAX_SLIDES) redirect("/admin/featured");
  const showing = slides.filter((s) => s.active).length;
  return (
    <FeaturedForm
      links={links}
      maxModels={MAX_SLIDE_MODELS}
      counter={{ index: showing, total: showing + 1 }}
      uploadsEnabled={cloudinaryConfigured()}
    />
  );
}
