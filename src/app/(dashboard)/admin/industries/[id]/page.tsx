// src/app/(dashboard)/admin/industries/[id]/page.tsx

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { EditContent } from "@/components/admin/website/edit-content";
import { IndustryForm } from "@/components/admin/website/industry-form";
import {
  getIndustryForEdit,
  industryFormOptions,
} from "@/lib/admin/website/industries";
import { deleteIndustry } from "@/lib/admin/website/industry-actions";
import { requireStaff } from "@/lib/auth/session";
import { UUID } from "@/lib/search-params";

export const metadata: Metadata = { title: "Edit industry" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function EditIndustryPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
      <EditIndustryView {...props} />
    </Suspense>
  );
}

async function EditIndustryView({ params, searchParams }: Props) {
  const [{ id }, sp, me] = await Promise.all([
    params,
    searchParams,
    requireStaff(),
  ]);
  if (!UUID.test(id)) notFound();
  const [industry, options] = await Promise.all([
    getIndustryForEdit(id),
    industryFormOptions(),
  ]);
  if (!industry) notFound();
  return (
    <EditContent
      list={{ href: "/admin/industries", label: "Industries" }}
      noun="industry"
      item={industry}
      site={`/industries/${industry.slug}`}
      created={sp.created === "1"}
      live="It's on the website and in the Industries menu now."
      onDelete={
        me.role === "ADMIN" ? deleteIndustry.bind(null, id, false) : undefined
      }
      warning={<>the photos uploaded into it. It can&apos;t be undone.</>}
    >
      <IndustryForm key={industry.id} industry={industry} options={options} />
    </EditContent>
  );
}
