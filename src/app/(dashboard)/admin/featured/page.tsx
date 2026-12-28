// src/app/(dashboard)/admin/featured/page.tsx
import { Plus, TriangleAlert } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { SlideControls } from "@/components/admin/slide-controls";
import { card, primary, successNotice } from "@/components/admin/styles";
import { Thumb } from "@/components/admin/thumb";
import { EmptyState, PageHeader, Pill } from "@/components/admin/ui";
import { listFeatured, MAX_SLIDES } from "@/lib/admin/featured";
import { getCurrentStaff } from "@/lib/auth/session";
import { formatPriceRange } from "@/lib/catalog/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Home slider" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function FeaturedPage(props: Props) {
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        section="/admin/featured"
        title="Home slider"
        description={`The large slider at the top of the home page: one product range per slide, in order. Up to ${MAX_SLIDES}.`}
      />
      {/* Session and searchParams are read inside <Suspense> so navigation stays instant */}
      <Suspense fallback={<AdminPageSkeleton list />}>
        <FeaturedView {...props} />
      </Suspense>
    </div>
  );
}

async function FeaturedView({ searchParams }: Props) {
  const [slides, staff, sp] = await Promise.all([
    listFeatured(),
    getCurrentStaff(),
    searchParams,
  ]);
  const showing = slides.filter((s) => s.active).length;
  const full = slides.length >= MAX_SLIDES;

  return (
    <>
      {sp.removed === "1" ? (
        <p className={successNotice}>
          Slide removed. Its products are still in the catalogue.
        </p>
      ) : null}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {showing} of {slides.length} slide{slides.length === 1 ? "" : "s"}{" "}
          showing on the home page.
        </p>
        {full ? (
          <span className="text-sm text-muted-foreground">
            The slider is full. Edit or remove a slide to make room.
          </span>
        ) : (
          <Link href="/admin/featured/new" className={primary}>
            <Plus className="size-4" aria-hidden="true" />
            Add slide
          </Link>
        )}
      </div>

      {slides.length ? (
        <ol className="space-y-3">
          {slides.map((s, i) => {
            const live = s.models.filter((m) => m.status === "ACTIVE");
            const warning = !s.models.length
              ? "No models yet"
              : !live.length
                ? "None of its models are published"
                : null;
            return (
              <li
                key={s.id}
                className={cn(
                  card,
                  "relative flex flex-wrap items-center gap-4 p-3 transition-colors hover:bg-[#fcfafa] sm:flex-nowrap",
                  !s.active && "bg-muted/40",
                )}
              >
                <span className="w-6 shrink-0 text-center font-heading text-lg font-semibold text-muted-foreground tabular-nums">
                  {i + 1}
                </span>
                <span
                  className={cn(
                    "grid h-20 w-28 shrink-0 place-items-center overflow-hidden rounded-xl border bg-linear-to-b from-muted/60 to-background",
                    !s.active && "opacity-50",
                  )}
                >
                  <Thumb src={s.image} width={224} className="p-1" />
                </span>
                <span className="min-w-0 flex-1 basis-56 space-y-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/admin/featured/${s.id}`}
                      className="line-clamp-1 font-medium after:absolute after:inset-0 hover:text-primary"
                    >
                      {s.title}
                    </Link>
                    {s.active ? null : <Pill tone="gray">Hidden</Pill>}
                  </span>
                  <span className="line-clamp-1 text-sm text-muted-foreground">
                    {s.text}
                  </span>
                  <span className="flex flex-wrap items-center gap-1.5 text-xs">
                    {live.slice(0, 5).map((m) => (
                      <span
                        key={m.id}
                        className="max-w-40 truncate rounded-md border bg-muted/40 px-1.5 py-0.5 font-medium"
                      >
                        {m.label}
                      </span>
                    ))}
                    {live.length > 5 ? (
                      <span className="text-muted-foreground">
                        +{live.length - 5} more
                      </span>
                    ) : null}
                    <span className="ml-1 text-muted-foreground tabular-nums">
                      {s.priceMin
                        ? formatPriceRange(s.priceMin, s.priceMax)
                        : "Price on request"}
                    </span>
                    {warning ? (
                      <span className="inline-flex items-center gap-1 text-amber-700">
                        <TriangleAlert
                          className="size-3.5"
                          aria-hidden="true"
                        />
                        {warning}
                      </span>
                    ) : null}
                  </span>
                </span>
                <SlideControls
                  id={s.id}
                  name={s.title}
                  active={s.active}
                  first={i === 0}
                  last={i === slides.length - 1}
                  canDelete={staff?.role === "ADMIN"}
                />
              </li>
            );
          })}
        </ol>
      ) : (
        <EmptyState
          title="The slider is empty"
          text="The home page hides the slider until you add a slide."
        />
      )}
    </>
  );
}
