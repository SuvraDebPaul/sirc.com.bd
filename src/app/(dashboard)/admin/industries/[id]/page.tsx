// src/app/(dashboard)/admin/industries/[id]/page.tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ContentTitle, ContentTools } from "@/components/admin/content-tools";
import { IndustryForm } from "@/components/admin/industry-form";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { successNotice } from "@/components/admin/styles";
import { PageHeader } from "@/components/admin/ui";
import { formatDateTime } from "@/lib/admin/format";
import {
  getIndustryForEdit,
  industryFormOptions,
} from "@/lib/admin/industries";
import { deleteIndustry } from "@/lib/admin/industry-actions";
import { requireStaff } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Edit industry" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
  const published = industry.status === "PUBLISHED";
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={{ href: "/admin/industries", label: "Industries" }}
        title={
          <ContentTitle published={published}>{industry.name}</ContentTitle>
        }
        description={`Last saved ${formatDateTime(industry.updatedAt)}`}
        actions={
          <ContentTools
            noun="industry"
            site={published ? `/industries/${industry.slug}` : undefined}
            onDelete={
              me.role === "ADMIN"
                ? deleteIndustry.bind(null, id, false)
                : undefined
            }
          >
            <p>
              This permanently deletes <strong>{industry.name}</strong> and the
              photos uploaded into it. It can&apos;t be undone.
            </p>
          </ContentTools>
        }
      />
      {sp.created === "1" ? (
        <p className={successNotice}>
          {published
            ? "Published. It's on the website and in the Industries menu now."
            : "Saved as a draft. Publish it when it's ready."}
        </p>
      ) : null}
      {/* Keyed by id only: remounting after each save would drop what the card says */}
      <IndustryForm key={industry.id} industry={industry} options={options} />
    </div>
  );
}
