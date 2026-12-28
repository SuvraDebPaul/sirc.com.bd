// src/app/(dashboard)/admin/services/[id]/page.tsx
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ContentTitle, ContentTools } from "@/components/admin/content-tools";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { ServiceForm } from "@/components/admin/service-form";
import { successNotice } from "@/components/admin/styles";
import { PageHeader } from "@/components/admin/ui";
import { formatDateTime } from "@/lib/admin/format";
import { deleteService } from "@/lib/admin/service-actions";
import { getServiceForEdit, serviceFormOptions } from "@/lib/admin/services";
import { requireStaff } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Edit service" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function EditServicePage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
      <EditServiceView {...props} />
    </Suspense>
  );
}

async function EditServiceView({ params, searchParams }: Props) {
  const [{ id }, sp, me] = await Promise.all([
    params,
    searchParams,
    requireStaff(),
  ]);
  if (!UUID.test(id)) notFound();
  const [service, options] = await Promise.all([
    getServiceForEdit(id),
    serviceFormOptions(),
  ]);
  if (!service) notFound();
  const published = service.status === "PUBLISHED";
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={{ href: "/admin/services", label: "Services" }}
        title={
          <ContentTitle published={published}>{service.title}</ContentTitle>
        }
        description={`Last saved ${formatDateTime(service.updatedAt)}`}
        actions={
          <ContentTools
            noun="service"
            site={published ? `/services/${service.slug}` : undefined}
            onDelete={
              me.role === "ADMIN"
                ? deleteService.bind(null, id, false)
                : undefined
            }
          >
            <p>
              This permanently deletes <strong>{service.title}</strong> and the
              photos uploaded into it. It can&apos;t be undone. Links to it from
              solution and industry pages are removed too.
            </p>
          </ContentTools>
        }
      />
      {sp.created === "1" ? (
        <p className={successNotice}>
          {published
            ? "Published. It's on the website now."
            : "Saved as a draft. Publish it when it's ready."}
        </p>
      ) : null}
      {/* Keyed by id only: remounting after each save would drop what the card says */}
      <ServiceForm key={service.id} service={service} options={options} />
    </div>
  );
}
