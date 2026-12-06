// src/app/(dashboard)/admin/featured/page.tsx
import { Plus, TriangleAlert } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { SlideControls } from "@/components/admin/slide-controls";
import { Thumb } from "@/components/admin/thumb";
import { EmptyState, PageHeader } from "@/components/admin/ui";
import { listFeatured, MAX_SLIDES } from "@/lib/admin/featured";
import { productStatusName } from "@/lib/admin/labels";
import { getCurrentStaff } from "@/lib/auth/session";
import { formatPriceRange } from "@/lib/catalog/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Home slider" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function FeaturedPage(props: Props) {
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Home slider"
        description={`The products in the large slider at the top of the home page, in order. Up to ${MAX_SLIDES}.`}
      />
      {/* Session and searchParams are read inside <Suspense> so navigation stays instant */}
      <Suspense fallback={<AdminPageSkeleton />}>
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
  const full = slides.length >= MAX_SLIDES;
  const showing = slides.filter(
    (s) => s.active && s.product.status === "ACTIVE",
  ).length;

  return (
    <>
      {sp.removed === "1" ? (
        <p className="mb-4 rounded-lg border border-emerald-600/20 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          Slide removed. The product is still in the catalogue.
        </p>
      ) : null}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {showing} of {slides.length} slide{slides.length === 1 ? "" : "s"}{" "}
          showing on the home page.
        </p>
        {full ? (
          <span className="text-sm text-muted-foreground">
            The slider is full. Replace or remove a slide to add another.
          </span>
        ) : (
          <Link
            href="/admin/featured/new"
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="size-4" aria-hidden="true" />
            Add slide
          </Link>
        )}
      </div>

      {slides.length ? (
        <ol className="space-y-3">
          {slides.map((s, i) => {
            const hiddenReason = !s.active
              ? "Hidden"
              : s.product.status !== "ACTIVE"
                ? `Not showing: product is ${productStatusName[s.product.status].toLowerCase()}`
                : null;
            return (
              <li
                key={s.id}
                className={cn(
                  "relative flex flex-wrap items-center gap-4 rounded-2xl border bg-background p-3 shadow-xs hover:bg-muted/30 sm:flex-nowrap",
                  hiddenReason && "bg-muted/40",
                )}
              >
                <span className="w-6 shrink-0 text-center font-heading text-lg font-semibold text-muted-foreground tabular-nums">
                  {i + 1}
                </span>
                <span
                  className={cn(
                    "grid h-16 w-24 shrink-0 place-items-center overflow-hidden rounded-lg border bg-linear-to-b from-muted/60 to-background",
                    hiddenReason && "opacity-50",
                  )}
                >
                  <Thumb src={s.heroImage} width={192} className="p-1" />
                </span>
                <span className="min-w-0 flex-1 basis-48">
                  <Link
                    href={`/admin/featured/${s.id}`}
                    className="line-clamp-1 font-medium after:absolute after:inset-0 hover:text-primary"
                  >
                    {s.product.name}
                  </Link>
                  <span className="line-clamp-1 text-sm text-muted-foreground">
                    {s.tagline}
                  </span>
                  <span className="flex flex-wrap items-center gap-x-3 text-sm">
                    <span className="tabular-nums">
                      {formatPriceRange(s.priceMin, s.priceMax)}
                    </span>
                    {hiddenReason ? (
                      <span className="inline-flex items-center gap-1 text-amber-700">
                        <TriangleAlert
                          className="size-3.5"
                          aria-hidden="true"
                        />
                        {hiddenReason}
                      </span>
                    ) : null}
                  </span>
                </span>
                <SlideControls
                  id={s.id}
                  name={s.product.name}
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
