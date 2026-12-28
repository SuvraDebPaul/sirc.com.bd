// src/app/(dashboard)/admin/deliveries/[id]/edit/page.tsx
// Change a draft or dispatched challan (delivered and cancelled ones are closed).

import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { DeliveryForm } from "@/components/admin/delivery-form";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { PageHeader } from "@/components/admin/ui";
import { deliveryFormValues } from "@/lib/admin/deliveries";
import { prisma } from "@/lib/prisma";

export const metadata: Metadata = { title: "Edit delivery challan" };

type Props = { params: Promise<{ id: string }> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function EditDeliveryPage(props: Props) {
  // Session and params are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
      <EditDeliveryView {...props} />
    </Suspense>
  );
}

async function EditDeliveryView({ params }: Props) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const initial = await deliveryFormValues(id);
  if (!initial) {
    const exists = await prisma.delivery.count({ where: { id } });
    if (exists) redirect(`/admin/deliveries/${id}`);
    notFound();
  }
  const status = await prisma.delivery.findUnique({
    where: { id },
    select: { status: true },
  });
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={{ href: `/admin/deliveries/${id}`, label: initial.number }}
        title={`Edit ${initial.number}`}
        description={
          initial.orderNumber
            ? `For sales order ${initial.orderNumber}.`
            : "For equipment going back after repair."
        }
      />
      <DeliveryForm
        initial={initial}
        canDispatch={status?.status === "DRAFT"}
      />
    </div>
  );
}
