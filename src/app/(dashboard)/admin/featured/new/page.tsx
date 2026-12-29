// src/app/(dashboard)/admin/featured/new/page.tsx
import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { PageHeader } from "@/components/admin/shared/page/page-header";
import { SlideForm } from "@/components/admin/website/slide-form";
import {
  MAX_SLIDE_MODELS,
  newSlidePlace,
  slidePages,
} from "@/lib/admin/website/slides";

export const metadata: Metadata = { title: "New slide" };

export default function NewSlidePage() {
  // The session is read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
      <NewSlideView />
    </Suspense>
  );
}

async function NewSlideView() {
  const [place, pages] = await Promise.all([newSlidePlace(), slidePages()]);
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={{ href: "/admin/featured", label: "Home slider" }}
        title="New slide"
      />
      <SlideForm pages={pages} place={place} maxModels={MAX_SLIDE_MODELS} />
    </div>
  );
}
