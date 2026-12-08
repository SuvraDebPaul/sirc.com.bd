// src/app/(dashboard)/admin/featured/[id]/page.tsx
import { ExternalLink, ImageOff } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { FeaturedForm } from "@/components/admin/featured-form";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { btn, successNotice } from "@/components/admin/styles";
import { Thumb } from "@/components/admin/thumb";
import { PageHeader, Pill } from "@/components/admin/ui";
import {
  getFeaturedForEdit,
  getSlideLinkOptions,
  MAX_SLIDE_MODELS,
} from "@/lib/admin/featured";
import { formatDateTime } from "@/lib/admin/format";
import { cloudinaryConfigured } from "@/lib/images/cloudinary";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const metadata: Metadata = { title: "Edit slide" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function EditSlidePage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <EditSlideView {...props} />
    </Suspense>
  );
}

async function EditSlideView({ params, searchParams }: Props) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const [slide, links, sp] = await Promise.all([
    getFeaturedForEdit(id),
    getSlideLinkOptions(),
    searchParams,
  ]);
  if (!slide) notFound();

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        section="/admin/featured/x"
        back={{ href: "/admin/featured", label: "Home slider" }}
        media={
          <span className="grid h-16 w-24 shrink-0 place-items-center overflow-hidden rounded-2xl border bg-linear-to-b from-muted/60 to-background shadow-xs">
            {slide.image ? (
              <Thumb
                src={slide.image}
                alt=""
                width={192}
                className="size-full object-contain p-1.5"
              />
            ) : (
              <ImageOff
                className="size-6 text-muted-foreground/60"
                aria-hidden="true"
              />
            )}
          </span>
        }
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span className="min-w-0 break-words">{slide.title}</span>
            <Pill tone={slide.active ? "green" : "gray"}>
              {slide.active
                ? `Slide ${slide.position} of ${slide.total}`
                : "Hidden"}
            </Pill>
          </span>
        }
        description={
          <>
            <span className="block truncate font-medium text-foreground/80">
              {slide.models.length
                ? `${slide.models.length} model${slide.models.length === 1 ? "" : "s"}: ${slide.models
                    .slice(0, 6)
                    .map((m) => m.label)
                    .join(", ")}${slide.models.length > 6 ? ", …" : ""}`
                : "No models yet"}
            </span>
            <span className="block text-xs">
              Last saved {formatDateTime(slide.updatedAt)}
              {slide.updatedBy ? ` by ${slide.updatedBy}` : ""}
            </span>
          </>
        }
        actions={
          <a href="/" target="_blank" rel="noopener noreferrer" className={btn}>
            <ExternalLink className="size-4" aria-hidden="true" />
            View home page
          </a>
        }
      />
      {sp.saved === "1" ? (
        <p className={successNotice}>
          Slide added to the home page{slide.active ? "" : " (hidden)"}.
        </p>
      ) : null}
      <FeaturedForm
        key={slide.id}
        slide={{
          ...slide,
          updatedAt: slide.updatedAt.toISOString(),
        }}
        links={links}
        maxModels={MAX_SLIDE_MODELS}
        counter={{ index: slide.position - 1, total: slide.total }}
        uploadsEnabled={cloudinaryConfigured()}
      />
    </div>
  );
}
