// src/app/(dashboard)/admin/featured/page.tsx
import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { ContentLines } from "@/components/admin/website/content-lines";
import { SlideLimit } from "@/components/admin/website/slide-limit";
import { listSlides } from "@/lib/admin/website/slides";
import { formatPriceRange, plural } from "@/lib/catalog/format";

export const metadata: Metadata = { title: "Home slider" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function SlidesPage(props: Props) {
  // The session is read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton cards />}>
      <SlidesView {...props} />
    </Suspense>
  );
}

async function SlidesView({ searchParams }: Props) {
  const [{ me, max, rows }, sp] = await Promise.all([
    listSlides(),
    searchParams,
  ]);
  const admin = me.role === "ADMIN";
  const on = rows.filter((s) => s.active);
  return (
    <div className="mx-auto max-w-[88rem]">
      {/* The top bar shows the page name */}
      <h1 className="sr-only">Home slider</h1>
      <ContentLines
        kind="slides"
        canDelete={admin}
        deleted={sp.deleted === "1"}
        what={on.length === 1 ? "slide" : "slides"}
        lead={<SlideLimit max={max} showing={on.length} canChange={admin} />}
        rows={rows.map((s) => {
          const live = s.models.filter((m) => m.live).length;
          return {
            id: s.id,
            name: s.title,
            path: "/",
            published: s.active,
            cover: s.image || null,
            detail: s.text,
            words: [s.text, ...s.models.flatMap((m) => [m.label, m.name])],
            missing: s.gaps.map((g) => g.label),
            amount: plural(live, "model"),
            when: s.priceMin
              ? `${s.priceMax ? "" : "From "}${formatPriceRange(s.priceMin, s.priceMax)}`
              : "Price on request",
          };
        })}
      />
    </div>
  );
}
