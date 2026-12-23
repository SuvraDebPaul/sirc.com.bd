// src/app/(dashboard)/admin/deliveries/[id]/page.tsx
// One delivery challan: the challan itself, where the deal stands, and its history.

import { History, PencilLine, ScanLine, Truck, UserRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DealFlowPanel } from "@/components/admin/deal-flow";
import {
  DeleteDeliveryButton,
  DeliveryStatusTools,
} from "@/components/admin/delivery-actions";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { poDetail } from "@/components/admin/po-panel";
import { NoteForm } from "@/components/admin/record-forms";
import { ChallanSerialsForm } from "@/components/admin/stock-forms";
import { StockNotice } from "@/components/admin/stock-parts";
import { btn, successNotice } from "@/components/admin/styles";
import { Timeline } from "@/components/admin/timeline";
import {
  DetailList,
  PageHeader,
  Panel,
  PdfButtons,
  StatusBadge,
} from "@/components/admin/ui";
import { DeliverySheet } from "@/components/quotations/delivery-sheet";
import { formatDateTime } from "@/lib/admin/format";
import { deliveryStatusName } from "@/lib/admin/labels";
import { getActivities } from "@/lib/admin/queries";
import { challanSerials } from "@/lib/admin/stock";
import { requireStaff } from "@/lib/auth/session";
import { loadDeliveryDoc } from "@/lib/deliveries/document";
import { formatDay } from "@/lib/quotations/dates";
import { serialKeys, stockWarnings } from "@/lib/stock/stock";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const metadata: Metadata = { title: "Delivery challan" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function DeliveryPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <DeliveryView {...props} />
    </Suspense>
  );
}

async function DeliveryView({ params, searchParams }: Props) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const [d, lines, activities, staff, sp] = await Promise.all([
    loadDeliveryDoc(id),
    challanSerials(id),
    getActivities("DELIVERY", id),
    requireStaff(),
    searchParams,
  ]);
  if (!d) notFound();
  const open = d.status === "DRAFT" || d.status === "DISPATCHED";
  const left = d.status === "DISPATCHED" || d.status === "DELIVERED";
  const warnings = d.status === "DRAFT" ? stockWarnings(lines) : [];
  // Once the goods have left, serial numbers are filled in here
  const followed = left ? lines.filter((l) => l.stock?.serials) : [];
  const missing = followed.some(
    (l) => serialKeys(l.serials).length < l.quantity,
  );

  return (
    <div className="mx-auto max-w-6xl">
      {sp.saved ? <p className={successNotice}>Challan saved.</p> : null}
      <PageHeader
        back={{ href: "/admin/deliveries", label: "Deliveries" }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span className="font-mono">{d.number}</span>
            <StatusBadge
              status={d.status}
              label={deliveryStatusName[d.status]}
            />
          </span>
        }
        description={`${d.shipTo.company || d.shipTo.name} · ${d.units} unit${d.units === 1 ? "" : "s"} · ${formatDay(d.date)}`}
        actions={
          <>
            {open ? (
              <Link href={`/admin/deliveries/${d.id}/edit`} className={btn}>
                <PencilLine className="size-4" aria-hidden="true" />
                Edit
              </Link>
            ) : null}
            <PdfButtons href={`/admin/deliveries/${d.id}/pdf`} />
          </>
        }
      />

      <DealFlowPanel anchor={{ delivery: d.id }} className="mb-6" />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-6">
          <DeliverySheet d={d} />

          {followed.length ? (
            <Panel
              id="serials"
              title="Serial numbers"
              icon={ScanLine}
              description={
                missing
                  ? "Some are missing. Add them here; the challan and stock are updated."
                  : "Correct a mistake here; the challan and stock are updated."
              }
            >
              <ChallanSerialsForm
                key={followed.map((l) => l.serials).join("|")}
                deliveryId={d.id}
                rows={followed.map((l) => ({
                  id: l.id,
                  name: l.name,
                  quantity: l.quantity,
                  serials: l.serials,
                  pick: l.stock?.units ?? [],
                }))}
              />
            </Panel>
          ) : null}

          <Panel title="Notes and history" icon={History}>
            <NoteForm subject="DELIVERY" id={d.id} />
            <div className="mt-6 border-t pt-6">
              <Timeline entries={activities} />
            </div>
          </Panel>
        </div>

        <div className="space-y-6 lg:sticky lg:top-24 lg:self-start">
          {open ? (
            <Panel title="Status" icon={Truck}>
              {warnings.length ? (
                <div className="mb-4">
                  <StockNotice
                    title="Doesn't match the stock"
                    items={warnings}
                  />
                </div>
              ) : null}
              <DeliveryStatusTools
                warnings={warnings}
                id={d.id}
                number={d.number}
                status={d.status}
                receiver={d.shipTo.name}
              />
            </Panel>
          ) : null}
          <Panel title="Details" icon={UserRound}>
            <DetailList
              items={[
                {
                  label: "Sales order",
                  value: (
                    <Link
                      href={`/admin/orders/${d.orderId}`}
                      className="font-mono text-[13px] text-primary hover:underline"
                    >
                      {d.orderNumber}
                    </Link>
                  ),
                },
                {
                  label: "Quotation",
                  value: d.quotation ? (
                    <Link
                      href={`/admin/quotations/${d.quotation.id}`}
                      className="font-mono text-[13px] text-primary hover:underline"
                    >
                      {d.quotation.number}
                    </Link>
                  ) : null,
                },
                poDetail(d.po),
                {
                  label: "Customer",
                  value: d.customerId ? (
                    <Link
                      href={`/admin/customers/${d.customerId}`}
                      className="text-primary hover:underline"
                    >
                      {d.shipTo.company || d.shipTo.name}
                    </Link>
                  ) : null,
                },
                {
                  label: "Contact",
                  value: `${d.shipTo.name}, ${d.shipTo.phone}`,
                },
                { label: "Delivery by", value: d.method },
                { label: "Ref / vehicle no.", value: d.trackingRef },
                {
                  label: "Dispatched",
                  value: d.dispatchedAt ? formatDateTime(d.dispatchedAt) : null,
                },
                {
                  label: "Delivered",
                  value: d.deliveredAt ? formatDateTime(d.deliveredAt) : null,
                },
                { label: "Received by", value: d.receivedBy },
                { label: "Prepared by", value: d.preparedBy?.name },
                { label: "Created", value: formatDateTime(d.createdAt) },
              ]}
            />
          </Panel>
          {staff.role === "ADMIN" ? (
            <Panel title="Admin">
              <DeleteDeliveryButton id={d.id} number={d.number} />
            </Panel>
          ) : null}
        </div>
      </div>
    </div>
  );
}
