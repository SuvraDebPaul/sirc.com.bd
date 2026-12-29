// src/app/(dashboard)/admin/deliveries/new/page.tsx
// A delivery challan for a sales order (?order=), pre-filled with everything left to send, or
// for repaired equipment that goes back without one (?repair=).

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { DeliveryForm } from "@/components/admin/sales/delivery-form";
import { PageHeader } from "@/components/admin/shared/page/page-header";
import { btn } from "@/components/admin/shared/styles";
import {
  newDeliveryValues,
  returnDeliveryValues,
} from "@/lib/admin/sales/deliveries";
import { one } from "@/lib/search-params";

export const metadata: Metadata = { title: "New delivery challan" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function NewDeliveryPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
      <NewDeliveryView {...props} />
    </Suspense>
  );
}

async function NewDeliveryView({ searchParams }: Props) {
  const sp = await searchParams;
  const repair = one(sp.repair);
  if (repair) {
    const initial = await returnDeliveryValues(repair);
    if (!initial) notFound();
    return (
      <div className="mx-auto max-w-[88rem]">
        <PageHeader
          back={{ href: `/admin/repairs/${repair}`, label: "Repair job" }}
          title="New delivery challan"
          description="For equipment going back after repair. When it's marked delivered, the repair jobs on it are returned too."
        />
        <DeliveryForm initial={initial} />
      </div>
    );
  }
  const order = one(sp.order);
  if (!order) notFound();
  const initial = await newDeliveryValues(order);
  if (!initial) notFound();
  const back = { href: `/admin/orders/${order}`, label: "Sales order" };
  if (initial === "nothing-left")
    return (
      <div className="mx-auto max-w-[88rem]">
        <PageHeader back={back} title="Nothing left to deliver" />
        <p className="text-sm text-muted-foreground">
          Every unit on this order is already on a delivery challan. Cancel a
          challan to send its items again.
        </p>
        <Link href={back.href} className={`${btn} mt-4`}>
          Back to the order
        </Link>
      </div>
    );
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={back}
        title="New delivery challan"
        description={`For sales order ${initial.orderNumber}${initial.quotationNumber ? ` (quotation ${initial.quotationNumber})` : ""}. Everything left is filled in; reduce it for a part delivery.`}
      />
      <DeliveryForm initial={initial} />
    </div>
  );
}
