// src/app/(dashboard)/admin/industries/[id]/page.tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { IndustryForm } from "@/components/admin/industry-form";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { PageHeader } from "@/components/admin/ui";
import {
  getIndustryForEdit,
  industryFormOptions,
} from "@/lib/admin/industries";
import { requireStaff } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Edit industry" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function EditIndustryPage(props: Props) {
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        section="/admin/industries/x"
        back={{ href: "/admin/industries", label: "Industries" }}
        title="Edit industry"
      />
      <Suspense fallback={<AdminPageSkeleton />}>
        <EditIndustryView {...props} />
      </Suspense>
    </div>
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
    // Keyed by id only: remounting after each save would drop the "Saved" message
    <IndustryForm
      key={industry.id}
      industry={industry}
      options={options}
      canDelete={me.role === "ADMIN"}
      created={sp.created === "1"}
    />
  );
}
