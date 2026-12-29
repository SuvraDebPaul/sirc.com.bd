// src/app/(dashboard)/admin/deliveries/[id]/page.tsx
// One delivery challan: where it is, the challan itself, its serial numbers and history.

import { CheckCheck, PencilLine, Truck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { WarrantyPanel } from "@/components/admin/after-sales/warranty-panel";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { DealFlowPanel } from "@/components/admin/sales/deal-flow";
import {
  DeleteDeliveryButton,
  DeliveryStatusTools,
} from "@/components/admin/sales/delivery-actions";
import { poDetail } from "@/components/admin/sales/po-panel";
import { DocRow, DocRows } from "@/components/admin/shared/lists/doc-rows";
import { StatusBadge } from "@/components/admin/shared/page/badges";
import { PdfButtons } from "@/components/admin/shared/page/document-buttons";
import { NotesAndHistory } from "@/components/admin/shared/page/notes-and-history";
import { Panel } from "@/components/admin/shared/page/panel";
import {
  Facts,
  HeroCall,
  HeroWhatsApp,
  heroButton,
  heroPrimary,
  RecordHero,
} from "@/components/admin/shared/page/record-hero";
import { card, successNotice } from "@/components/admin/shared/styles";
import { ChallanSerialsForm } from "@/components/admin/stock/stock-forms";
import { StockNotice } from "@/components/admin/stock/stock-parts";
import { DeliverySheet } from "@/components/documents/delivery-sheet";
import { deliveryWarranties } from "@/lib/admin/after-sales/warranties";
import { getActivities } from "@/lib/admin/shared/activity";
import { formatDateTime } from "@/lib/admin/shared/format";
import { deliveryStatusName } from "@/lib/admin/shared/labels";
import { deliveryMessage, whatsappTo } from "@/lib/admin/shared/messages";
import { challanSerials } from "@/lib/admin/stock/stock";
import { requireStaff } from "@/lib/auth/session";
import { dhakaToday, formatDay } from "@/lib/dates";
import { loadDeliveryDoc } from "@/lib/deliveries/document";
import { UUID } from "@/lib/search-params";
import { serialKeys, stockWarnings } from "@/lib/stock/stock";
import { plural } from "@/lib/todo/todo";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const metadata: Metadata = { title: "Delivery challan" };

export default function DeliveryPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton record />}>
      <DeliveryView {...props} />
    </Suspense>
  );
}

async function DeliveryView({ params, searchParams }: Props) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const [d, lines, activities, staff, sp, warranties] = await Promise.all([
    loadDeliveryDoc(id),
    challanSerials(id),
    getActivities("DELIVERY", id),
    requireStaff(),
    searchParams,
    deliveryWarranties(id),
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

  const repairs = d.items.flatMap((i) =>
    i.repairs.map((r) => ({ ...r, name: i.name })),
  );
  const customer = d.shipTo.company || d.shipTo.name;
  const withoutWarranty =
    warranties?.lines.reduce((n, l) => n + l.serials.length, 0) ?? 0;

  return (
    <div className="mx-auto max-w-[88rem]">
      {sp.saved ? <p className={successNotice}>Challan saved.</p> : null}
      <RecordHero
        back={{ href: "/admin/deliveries", label: "Deliveries" }}
        title={customer}
        badge={
          <StatusBadge status={d.status} label={deliveryStatusName[d.status]} />
        }
        description={[
          d.number,
          d.shipTo.company && d.shipTo.name,
          d.orderNumber ? `For sales order ${d.orderNumber}` : "After repair",
        ]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <>
            <HeroCall phone={d.shipTo.phone} />
            <HeroWhatsApp
              href={whatsappTo(
                d.shipTo.phone,
                deliveryMessage({ ...d, name: d.shipTo.name }, staff.name),
              )}
            />
            <PdfButtons
              href={`/admin/deliveries/${d.id}/pdf`}
              what="Challan"
              className={heroButton}
            />
            {open ? (
              <Link
                href={`/admin/deliveries/${d.id}/edit`}
                className={heroButton}
              >
                <PencilLine className="size-4" aria-hidden="true" />
                Edit
              </Link>
            ) : null}
            {d.status === "DRAFT" ? (
              <a href="#status" className={heroPrimary}>
                <Truck className="size-4" aria-hidden="true" />
                Dispatch
              </a>
            ) : d.status === "DISPATCHED" ? (
              <a href="#status" className={heroPrimary}>
                <CheckCheck className="size-4" aria-hidden="true" />
                Mark delivered
              </a>
            ) : null}
          </>
        }
        facts={[
          { label: "Goods", value: plural(d.units, "unit") },
          { label: "Challan date", value: formatDay(d.date) },
          {
            label: "Delivery by",
            value:
              [d.method, d.trackingRef].filter(Boolean).join(" · ") ||
              "Not set",
          },
          d.status === "DELIVERED"
            ? {
                label: "Received by",
                value: d.receivedBy || "Name not recorded",
              }
            : {
                label: "Dispatched",
                value: d.dispatchedAt
                  ? formatDateTime(d.dispatchedAt)
                  : "Not yet",
              },
        ]}
      />

      <DealFlowPanel
        anchor={{ delivery: d.id }}
        className="mb-5"
        skip={[`/admin/deliveries/${d.id}`]}
      />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 space-y-5">
          <div className={card}>
            <DeliverySheet
              d={d}
              className="rounded-[inherit] border-0 shadow-none"
            />
          </div>

          {followed.length ? (
            <Panel
              id="serials"
              title="Serial numbers"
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

          {warranties ? (
            <WarrantyPanel
              deliveryId={d.id}
              w={warranties}
              today={dhakaToday()}
            />
          ) : null}

          <Panel title="Notes and history">
            <NotesAndHistory
              subject="DELIVERY"
              id={d.id}
              entries={activities}
            />
          </Panel>
        </div>

        <div className="min-w-0 space-y-5">
          {open ? (
            <Panel
              id="status"
              title="Status"
              description={
                d.status === "DRAFT"
                  ? "The goods are still here."
                  : "On the way to the customer."
              }
            >
              {warnings.length ? (
                <div className="mb-4">
                  <StockNotice
                    title="Doesn't match the stock"
                    items={warnings}
                  />
                </div>
              ) : null}
              {repairs.length ? (
                <p className="mb-4 text-[13px] text-muted-foreground">
                  When it's marked delivered,{" "}
                  {plural(repairs.length, "repair job")} on it{" "}
                  {repairs.length === 1 ? "is" : "are"} returned too.
                </p>
              ) : null}
              {withoutWarranty ? (
                <p className="mb-4 text-[13px] text-muted-foreground">
                  {plural(withoutWarranty, "serial number")} without a warranty
                  certificate.{" "}
                  <a
                    href="#warranty"
                    className="font-medium text-primary hover:underline"
                  >
                    Make them
                  </a>
                </p>
              ) : null}
              <DeliveryStatusTools
                certificates={
                  warranties?.certificates.filter((c) => !c.voided).length ?? 0
                }
                warnings={warnings}
                id={d.id}
                number={d.number}
                status={d.status}
                receiver={d.shipTo.name}
              />
            </Panel>
          ) : null}

          {repairs.length ? (
            <Panel title="For repair" bodyClassName="p-2">
              <DocRows>
                {repairs.map((r) => (
                  <DocRow
                    key={r.id}
                    href={`/admin/repairs/${r.id}`}
                    title={r.number}
                    note={r.name}
                  />
                ))}
              </DocRows>
            </Panel>
          ) : null}

          <Panel title="Deliver to">
            <Facts
              items={[
                {
                  label: "Customer",
                  value: d.customerId ? (
                    <Link
                      href={`/admin/customers/${d.customerId}`}
                      className="hover:text-primary hover:underline"
                    >
                      {customer}
                    </Link>
                  ) : (
                    customer
                  ),
                },
                {
                  label: "Contact",
                  value: d.shipTo.company ? d.shipTo.name : null,
                },
                {
                  label: "Phone",
                  value: (
                    <a
                      href={`tel:${d.shipTo.phone}`}
                      className="tabular-nums hover:text-primary"
                    >
                      {d.shipTo.phone}
                    </a>
                  ),
                },
                {
                  label: "Address",
                  value: (
                    <span className="whitespace-pre-line">
                      {d.shipTo.address}
                    </span>
                  ),
                },
              ]}
            />
          </Panel>

          <Panel title="Details">
            <Facts
              items={[
                {
                  label: "Sales order",
                  value: d.orderId ? (
                    <Link
                      href={`/admin/orders/${d.orderId}`}
                      className="tabular-nums hover:text-primary hover:underline"
                    >
                      {d.orderNumber}
                    </Link>
                  ) : null,
                },
                {
                  label: "Quotation",
                  value: d.quotation ? (
                    <Link
                      href={`/admin/quotations/${d.quotation.id}`}
                      className="tabular-nums hover:text-primary hover:underline"
                    >
                      {d.quotation.number}
                    </Link>
                  ) : null,
                },
                poDetail(d.po),
                {
                  label: "Dispatched",
                  value: d.dispatchedAt ? formatDateTime(d.dispatchedAt) : null,
                },
                {
                  label: "Delivered",
                  value: d.deliveredAt ? formatDateTime(d.deliveredAt) : null,
                },
                { label: "Prepared by", value: d.preparedBy?.name },
                { label: "Created", value: formatDateTime(d.createdAt) },
              ]}
            />
          </Panel>

          {staff.role === "ADMIN" ? (
            <Panel title="More">
              <DeleteDeliveryButton id={d.id} number={d.number} />
              <p className="mt-3 text-xs text-muted-foreground">
                Only admins can delete. Cancelling keeps the challan and its
                number on record.
              </p>
            </Panel>
          ) : null}
        </div>
      </div>
    </div>
  );
}
