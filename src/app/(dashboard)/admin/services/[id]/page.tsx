// src/app/(dashboard)/admin/services/[id]/page.tsx

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { EditContent } from "@/components/admin/website/edit-content";
import { ServiceForm } from "@/components/admin/website/service-form";
import { deleteService } from "@/lib/admin/website/service-actions";
import {
  getServiceForEdit,
  serviceFormOptions,
} from "@/lib/admin/website/services";
import { requireStaff } from "@/lib/auth/session";
import { UUID } from "@/lib/search-params";

export const metadata: Metadata = { title: "Edit service" };

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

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
  return (
    <EditContent
      list={{ href: "/admin/services", label: "Services" }}
      noun="service"
      item={{ ...service, name: service.title }}
      site={`/services/${service.slug}`}
      created={sp.created === "1"}
      live="It's on the website now."
      onDelete={
        me.role === "ADMIN" ? deleteService.bind(null, id, false) : undefined
      }
      warning={
        <>
          the photos uploaded into it. It can&apos;t be undone. Links to it from
          solution and industry pages are removed too.
        </>
      }
    >
      <ServiceForm key={service.id} service={service} options={options} />
    </EditContent>
  );
}
