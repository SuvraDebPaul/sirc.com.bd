// src/app/(dashboard)/admin/featured/[id]/page.tsx

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { PageHeader } from "@/components/admin/shared/page/page-header";
import { successNotice } from "@/components/admin/shared/styles";
import {
  ContentTitle,
  ContentTools,
} from "@/components/admin/website/content-tools";
import { homeWords } from "@/components/admin/website/page-words";
import { SlideForm } from "@/components/admin/website/slide-form";
import { formatDateTime } from "@/lib/admin/shared/format";
import { deleteSlide } from "@/lib/admin/website/slide-actions";
import {
  getSlideForEdit,
  MAX_SLIDE_MODELS,
  slidePages,
} from "@/lib/admin/website/slides";
import { requireStaff } from "@/lib/auth/session";
import { UUID } from "@/lib/search-params";

export const metadata: Metadata = { title: "Edit slide" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function EditSlidePage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
      <EditSlideView {...props} />
    </Suspense>
  );
}

async function EditSlideView({ params, searchParams }: Props) {
  const [{ id }, sp, me] = await Promise.all([
    params,
    searchParams,
    requireStaff(),
  ]);
  if (!UUID.test(id)) notFound();
  const [slide, pages] = await Promise.all([getSlideForEdit(id), slidePages()]);
  if (!slide) notFound();
  const showing = slide.status === "PUBLISHED";
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={{ href: "/admin/featured", label: "Home slider" }}
        title={
          <ContentTitle published={showing} words={homeWords}>
            {slide.title}
          </ContentTitle>
        }
        description={`Last saved ${formatDateTime(slide.updatedAt)}${slide.updatedBy ? ` by ${slide.updatedBy}` : ""}`}
        actions={
          <ContentTools
            noun="slide"
            words={homeWords}
            site={showing ? "/" : undefined}
            onDelete={
              me.role === "ADMIN"
                ? deleteSlide.bind(null, id, false)
                : undefined
            }
          >
            <p>
              This permanently deletes the slide <strong>{slide.title}</strong>{" "}
              and its photo. Its products stay in the catalogue. It can&apos;t
              be undone.
            </p>
          </ContentTools>
        }
      />
      {sp.created === "1" ? (
        <p className={successNotice}>
          {showing
            ? "Saved. It's on the home page now, as the last slide."
            : "Saved and hidden. Show it when it's ready."}
        </p>
      ) : null}
      {/* Keyed by id only: remounting after each save would drop what the card says */}
      <SlideForm
        key={slide.id}
        slide={slide}
        pages={pages}
        place={slide.place}
        maxModels={MAX_SLIDE_MODELS}
      />
    </div>
  );
}
