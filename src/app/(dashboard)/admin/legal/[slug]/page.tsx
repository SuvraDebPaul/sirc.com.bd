// src/app/(dashboard)/admin/legal/[slug]/page.tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { PageHeader } from "@/components/admin/shared/page/page-header";
import {
  ContentTitle,
  ContentTools,
} from "@/components/admin/website/content-tools";
import { LegalForm } from "@/components/admin/website/legal-form";
import { policyWords } from "@/components/admin/website/page-words";
import { getPolicyForEdit, isLegalSlug } from "@/lib/admin/website/legal";
import { formatDay } from "@/lib/dates";

export const metadata: Metadata = { title: "Edit policy" };

type Props = { params: Promise<{ slug: string }> };

export default function EditPolicyPage(props: Props) {
  // The session (admins only) and params are read inside <Suspense>
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
      <EditPolicyView {...props} />
    </Suspense>
  );
}

async function EditPolicyView({ params }: Props) {
  const { slug } = await params;
  if (!isLegalSlug(slug)) notFound();
  const policy = await getPolicyForEdit(slug);
  const written = Boolean(policy.day);
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={{ href: "/admin/legal", label: "Policies" }}
        title={
          <ContentTitle published={written} words={policyWords}>
            {policy.title}
          </ContentTitle>
        }
        description={
          policy.day
            ? `The website says it was last changed on ${formatDay(policy.day)}`
            : undefined
        }
        actions={
          <ContentTools noun="policy" site={written ? `/${slug}` : undefined} />
        }
      />
      <LegalForm key={slug} policy={policy} />
    </div>
  );
}
