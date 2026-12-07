// src/app/(dashboard)/admin/legal/page.tsx
import { ScrollText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { PageHeader } from "@/components/admin/ui";
import { listLegalPages } from "@/lib/admin/legal";

export const metadata: Metadata = { title: "Policies" };

export default function LegalAdminPage() {
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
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
    <ul className="divide-y rounded-2xl border bg-background shadow-xs">
      {pages.map((p) => (
        <li key={p.slug}>
          <Link
            href={`/admin/legal/${p.slug}`}
            className="flex items-start gap-4 p-5 hover:bg-muted/40"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
              <ScrollText className="size-5" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-medium">{p.title}</span>
              <span className="block text-sm text-muted-foreground">
                /{p.slug}
                {p.updatedAt
                  ? ` · last updated ${p.updatedAt.toLocaleDateString("en-GB", { dateStyle: "medium", timeZone: "Asia/Dhaka" })}`
                  : " · not written yet"}
              </span>
              {p.summary ? (
                <span className="mt-1 block text-sm text-muted-foreground">
                  {p.summary}
                </span>
              ) : null}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
