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
            className="group flex h-full flex-col admin-card p-5 transition-colors hover:bg-[#fcfafa]"
          >
            <span className="flex items-start justify-between gap-3">
              <ScrollText
                className="size-5 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              {p.updatedAt ? (
                <span className="rounded-full bg-emerald-600/10 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
                  Published
                </span>
              ) : (
                <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-800">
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
            <span className="mt-5 flex items-center justify-between gap-2 border-t border-border/60 pt-3 text-xs text-muted-foreground">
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
