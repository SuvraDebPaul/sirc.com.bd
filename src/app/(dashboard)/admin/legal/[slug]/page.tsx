// src/app/(dashboard)/admin/legal/[slug]/page.tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LegalForm } from "@/components/admin/legal-form";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { PageHeader } from "@/components/admin/ui";
import { getLegalForEdit, isLegalSlug } from "@/lib/admin/legal";

export const metadata: Metadata = { title: "Edit policy" };

type Props = { params: Promise<{ slug: string }> };

export default function EditLegalPage(props: Props) {
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        section="/admin/legal/x"
        back={{ href: "/admin/legal", label: "Policies" }}
        title="Edit policy"
      />
      <Suspense fallback={<AdminPageSkeleton />}>
        <EditLegalView {...props} />
      </Suspense>
    </div>
  );
}

async function EditLegalView({ params }: Props) {
  const { slug } = await params;
  if (!isLegalSlug(slug)) notFound();
  const doc = await getLegalForEdit(slug);
  return <LegalForm key={slug} doc={doc} />;
}
