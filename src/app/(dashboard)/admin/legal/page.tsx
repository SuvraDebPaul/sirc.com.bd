// src/app/(dashboard)/admin/legal/page.tsx
import { ArrowRight, ScrollText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { PageHeader } from "@/components/admin/ui";
import { listLegalPages } from "@/lib/admin/legal";

export const metadata: Metadata = { title: "Policies" };

export default function LegalAdminPage() {
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        section="/admin/legal"
        title="Policies"
        description="Privacy, terms and returns, linked at the bottom of every page. Have changes checked before you save: they go live straight away."
      />
      {/* The session (admins only) is read inside <Suspense> */}
      <Suspense fallback={<AdminPageSkeleton />}>
        <LegalList />
      </Suspense>
    </div>
  );
}

async function LegalList() {
  const pages = await listLegalPages();
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {pages.map((p) => (
        <li key={p.slug}>
          <Link
            href={`/admin/legal/${p.slug}`}
            className="group flex h-full flex-col rounded-2xl border bg-background p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md"
          >
            <span className="flex items-start justify-between gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                <ScrollText className="size-5" aria-hidden="true" />
              </span>
              {p.updatedAt ? (
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 ring-1 ring-emerald-600/20 ring-inset">
                  Published
                </span>
              ) : (
                <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-amber-600/20 ring-inset">
                  Not written yet
                </span>
              )}
            </span>
            <span className="mt-4 block font-heading text-base font-semibold group-hover:text-primary">
              {p.title}
            </span>
            {p.summary ? (
              <span className="mt-1 block flex-1 text-sm leading-relaxed text-muted-foreground">
                {p.summary}
              </span>
            ) : (
              <span className="flex-1" />
            )}
            <span className="mt-5 flex items-center justify-between gap-2 border-t pt-3 text-xs text-muted-foreground">
              <span>
                /{p.slug}
                {p.updatedAt
                  ? ` · updated ${p.updatedAt.toLocaleDateString("en-GB", { dateStyle: "medium", timeZone: "Asia/Dhaka" })}`
                  : ""}
              </span>
              <span className="inline-flex items-center gap-1 font-medium text-foreground group-hover:text-primary">
                Edit
                <ArrowRight
                  className="size-3.5 transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
