// src/app/(dashboard)/admin/deliveries/[id]/page.tsx
// One delivery challan: the challan itself, where the deal stands, and its history.

import {
  FileText,
  History,
  PencilLine,
  Printer,
  Truck,
  UserRound,
} from "lucide-react";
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
import { NoteForm } from "@/components/admin/record-forms";
import { btn, card, successNotice } from "@/components/admin/styles";
import { Timeline } from "@/components/admin/timeline";
import {
  DetailList,
  PageHeader,
  Panel,
  StatusBadge,
} from "@/components/admin/ui";
import { formatDateTime } from "@/lib/admin/format";
import { deliveryStatusName } from "@/lib/admin/labels";
import { getActivities } from "@/lib/admin/queries";
import { requireStaff } from "@/lib/auth/session";
import { loadDeliveryDoc } from "@/lib/deliveries/document";
import { formatDay } from "@/lib/quotations/dates";
import { cn } from "@/lib/utils";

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
  const [d, activities, staff, sp] = await Promise.all([
    loadDeliveryDoc(id),
    getActivities("DELIVERY", id),
    requireStaff(),
    searchParams,
  ]);
  if (!d) notFound();
  const open = d.status === "DRAFT" || d.status === "DISPATCHED";
  const facts: [string, string | null][] = [
    ["Challan date", formatDay(d.date)],
    ["Sales order#", d.orderNumber],
    ["Quotation#", d.quotation?.number ?? null],
    ["Delivery by", d.method],
    ["Ref / vehicle#", d.trackingRef],
  ];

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
            <a
              href={`/admin/deliveries/${d.id}/pdf`}
              target="_blank"
              rel="noopener"
              className={btn}
            >
              <FileText className="size-4" aria-hidden="true" />
              Challan PDF
            </a>
            <a
              href={`/admin/deliveries/${d.id}/pdf?style=pad`}
              target="_blank"
              rel="noopener"
              className={btn}
              title="No letterhead, for printing on the pre-printed pad"
            >
              <Printer className="size-4" aria-hidden="true" />
              Pad print
            </a>
          </>
        }
      />

      <DealFlowPanel anchor={{ delivery: d.id }} className="mb-6" />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-6">
          <article className={cn(card, "p-5 text-sm sm:p-8")}>
            <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-primary pb-5">
              <div className="text-xs leading-relaxed text-muted-foreground">
                <p className="font-heading text-base font-semibold text-foreground">
                  {d.seller.name}
                </p>
                <p>{d.seller.address}</p>
              </div>
              <div className="sm:text-right">
                <p className="font-heading text-2xl font-light tracking-[0.08em]">
                  DELIVERY CHALLAN
                </p>
                <p className="mt-0.5 font-mono text-[13px] font-semibold">
                  # {d.number}
                </p>
              </div>
            </header>
            <div className="mt-5 grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
              <div>
                <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                  Deliver to
                </p>
                <p className="mt-1 text-base font-semibold">
                  {d.shipTo.company || d.shipTo.name}
                </p>
                {d.shipTo.company ? <p>Attn: {d.shipTo.name}</p> : null}
                <p className="whitespace-pre-line">{d.shipTo.address}</p>
                <p className="text-muted-foreground">{d.shipTo.phone}</p>
              </div>
              <dl className="grid grid-cols-2 content-start gap-x-6 gap-y-2 sm:grid-cols-1 sm:text-right">
                {facts
                  .filter(([, v]) => v)
                  .map(([name, value]) => (
                    <div key={name}>
                      <dt className="text-[11px] text-muted-foreground uppercase">
                        {name}
                      </dt>
                      <dd className="font-semibold">{value}</dd>
                    </div>
                  ))}
              </dl>
            </div>

            <div className="mt-6 overflow-x-auto rounded-xl border">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-left text-xs text-muted-foreground uppercase">
                  <tr>
                    <th className="w-10 px-3 py-2 font-medium">#</th>
                    <th className="px-3 py-2 font-medium">
                      Item &amp; description
                    </th>
                    <th className="px-3 py-2 text-right font-medium">Qty</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {d.items.map((item, i) => (
                    <tr key={item.id} className="align-top">
                      <td className="px-3 py-2.5 text-muted-foreground">
                        {i + 1}
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="block font-medium">{item.name}</span>
                        {item.brand || item.model ? (
                          <span className="block text-xs text-muted-foreground">
                            {[
                              item.brand && `Brand: ${item.brand}`,
                              item.model && `Model: ${item.model}`,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </span>
                        ) : null}
                        {item.serials.length ? (
                          <span className="mt-1 block font-mono text-xs text-muted-foreground">
                            S/N: {item.serials.join(", ")}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap tabular-nums">
                        {item.quantity} {item.unit}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t">
                  <tr>
                    <td
                      colSpan={2}
                      className="px-3 py-2 text-right font-medium"
                    >
                      Total quantity
                    </td>
                    <td className="px-3 py-2 text-right font-semibold tabular-nums">
                      {d.units}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
            {d.notes ? (
              <div className="mt-5">
                <h2 className="text-xs font-semibold tracking-wider text-primary uppercase">
                  Notes
                </h2>
                <p className="mt-1 whitespace-pre-line">{d.notes}</p>
              </div>
            ) : null}
            {d.deliveryNote ? (
              <p className="mt-6 text-muted-foreground">{d.deliveryNote}</p>
            ) : null}
            <div className="mt-8 grid gap-8 sm:grid-cols-2">
              <div>
                {d.preparedBy?.signatureUrl ? (
                  // biome-ignore lint/performance/noImgElement: Cloudinary-trimmed signature
                  <img
                    src={d.preparedBy.signatureUrl}
                    alt={`${d.preparedBy.name}'s signature`}
                    className="h-12 w-auto max-w-48 object-contain object-left"
                  />
                ) : (
                  <div className="h-12" />
                )}
                <div className="border-t pt-1.5">
                  <p className="font-semibold">For {d.seller.name}</p>
                  {d.preparedBy ? (
                    <p className="text-muted-foreground">
                      {d.preparedBy.name}
                      {d.preparedBy.designation
                        ? `, ${d.preparedBy.designation}`
                        : ""}
                    </p>
                  ) : null}
                </div>
              </div>
              <div>
                <div className="h-12" />
                <div className="border-t pt-1.5">
                  <p className="font-semibold">Received by</p>
                  <p className="text-muted-foreground">
                    {d.receivedBy
                      ? `${d.receivedBy}${d.deliveredAt ? `, ${formatDateTime(d.deliveredAt)}` : ""}`
                      : "Name, signature & seal"}
                  </p>
                </div>
              </div>
            </div>
          </article>

          <Panel title="Notes and history" icon={History}>
            <NoteForm subject="DELIVERY" id={d.id} />
            <div className="mt-6 border-t pt-6">
              <Timeline entries={activities} />
            </div>
          </Panel>
        </div>

        <div className="space-y-6 lg:sticky lg:top-6 lg:self-start">
          {open ? (
            <Panel title="Status" icon={Truck}>
              <DeliveryStatusTools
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
