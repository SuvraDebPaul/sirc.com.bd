// src/app/(dashboard)/admin/orders/[id]/page.tsx
// One sales order: what was ordered, how far it's delivered, invoiced and paid, what it cost,
// and everything said and done about it. Prints as a plain order sheet.

import { Check, MessageCircle, Phone, ReceiptText, Truck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DealCostsPanel, DealProfitPanel } from "@/components/admin/deal-costs";
import { DealFlowPanel } from "@/components/admin/deal-flow";
import { DocRow, DocRows } from "@/components/admin/doc-rows";
import { NameTile } from "@/components/admin/list-line";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { PoPanel } from "@/components/admin/po-panel";
import {
  NoteForm,
  PrintButton,
  StatusButtons,
} from "@/components/admin/record-forms";
import {
  Facts,
  heroButton,
  heroPrimary,
  RecordHero,
} from "@/components/admin/record-hero";
import { Timeline } from "@/components/admin/timeline";
import { Panel, StatusBadge } from "@/components/admin/ui";
import { deliveryAreaLabel } from "@/config/commerce";
import {
  formatDateTime,
  formatPhone,
  orderMessage,
  whatsappTo,
} from "@/lib/admin/format";
import {
  deliveryStatusName,
  invoiceState,
  invoiceStatusName,
  orderNext,
  orderStatusName,
} from "@/lib/admin/labels";
import { getActivities, getOrder, otherOrdersFor } from "@/lib/admin/queries";
import { requireStaff } from "@/lib/auth/session";
import { formatPrice } from "@/lib/catalog/format";
import { shownItem } from "@/lib/catalog/naming";
import { toPo } from "@/lib/customer-po/po";
import { invoiceDue } from "@/lib/invoices/terms";
import { dhakaToday, formatDay } from "@/lib/quotations/dates";
import { plural } from "@/lib/todo/todo";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Order" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The status buttons say what happened. */
const statusAction = {
  ...orderStatusName,
  CONFIRMED: "Confirm order",
  SHIPPED: "Mark as shipped",
  DELIVERED: "Mark as delivered",
  CANCELLED: "Cancel order",
};

export default function OrderPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton record />}>
      <OrderView {...props} />
    </Suspense>
  );
}

async function OrderView({ params }: Props) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const order = await getOrder(id);
  if (!order) notFound();

  const [staff, activities, others] = await Promise.all([
    requireStaff(),
    getActivities("ORDER", order.id),
    otherOrdersFor(order.phone, order.id),
  ]);
  const zoneLabel = deliveryAreaLabel(order.deliveryZone);
  const next = orderNext[order.status];
  const sentOf = (i: (typeof order.items)[number], states: string[]) =>
    i.deliveryItems
      .filter((d) => states.includes(d.delivery.status))
      .reduce((n, d) => n + d.quantity, 0);
  const leftToSend = order.items.reduce(
    (n, i) =>
      n +
      Math.max(0, i.quantity - sentOf(i, ["DRAFT", "DISPATCHED", "DELIVERED"])),
    0,
  );
  const hasChallans = order.deliveries.some((d) => d.status !== "CANCELLED");

  const ordered = order.items.reduce((n, i) => n + i.quantity, 0);
  const delivered = order.items.reduce(
    (n, i) => n + sentOf(i, ["DELIVERED"]),
    0,
  );
  const sums: [string, string][] = [["Subtotal", formatPrice(order.subtotal)]];
  if (order.discount)
    sums.push(["Discount", `−${formatPrice(order.discount)}`]);
  sums.push([
    `Delivery (${zoneLabel})`,
    order.deliveryFee ? formatPrice(order.deliveryFee) : "Free",
  ]);
  if (order.vatAmount) sums.push(["VAT", formatPrice(order.vatAmount)]);
  if (order.aitAmount) sums.push(["AIT", formatPrice(order.aitAmount)]);
  if (order.adjustment)
    sums.push([
      "Adjustment",
      `${order.adjustment < 0 ? "−" : ""}${formatPrice(Math.abs(order.adjustment))}`,
    ]);
  const live = order.status !== "CANCELLED";
  const invoices = order.invoices.filter((i) => i.status !== "VOID");
  const issued = invoices.filter((i) => i.status !== "DRAFT");
  const due = issued.reduce((n, i) => n + invoiceDue(i), 0);
  // The one button that moves the order on stands out
  const main =
    order.status === "PENDING"
      ? "confirm"
      : live && leftToSend
        ? "deliver"
        : live && !invoices.length
          ? "invoice"
          : null;
  const look = (button: typeof main) =>
    main === button ? heroPrimary : heroButton;

  return (
    <div className="mx-auto max-w-[88rem]">
      {/* The dark header doesn't print */}
      <div className="mb-6 hidden print:block">
        <p className="font-heading text-xl font-semibold">
          Sales order {order.number}
        </p>
        <p className="mt-1 text-sm">
          {[
            order.company || order.name,
            formatDateTime(order.createdAt),
            orderStatusName[order.status],
          ].join(" · ")}
        </p>
      </div>
      <div className="print:hidden">
        <RecordHero
          back={{ href: "/admin/orders", label: "Sales orders" }}
          title={order.company || order.name}
          badge={
            <StatusBadge
              status={order.status}
              label={orderStatusName[order.status]}
            />
          }
          description={[
            order.number,
            order.company && order.name,
            order.quotation
              ? `From quotation ${order.quotation.number}`
              : "Placed on the website, cash on delivery",
          ]
            .filter(Boolean)
            .join(" · ")}
          actions={
            <>
              <a href={`tel:${order.phone}`} className={heroButton}>
                <Phone className="size-4" aria-hidden="true" />
                Call
              </a>
              <a
                href={whatsappTo(order.phone, orderMessage(order, staff.name))}
                target="_blank"
                rel="noopener noreferrer"
                className={heroButton}
              >
                <MessageCircle className="size-4" aria-hidden="true" />
                WhatsApp
              </a>
              <PrintButton className={heroButton} />
              {live ? (
                <Link
                  href={`/admin/invoices/new?order=${order.id}`}
                  className={look("invoice")}
                >
                  <ReceiptText className="size-4" aria-hidden="true" />
                  {invoices.length ? "Another invoice" : "Create invoice"}
                </Link>
              ) : null}
              {live && leftToSend ? (
                <Link
                  href={`/admin/deliveries/new?order=${order.id}`}
                  className={look("deliver")}
                >
                  <Truck className="size-4" aria-hidden="true" />
                  {hasChallans ? "Deliver the rest" : "Create challan"}
                </Link>
              ) : null}
              {main === "confirm" ? (
                <a href="#status" className={heroPrimary}>
                  <Check className="size-4" aria-hidden="true" />
                  Confirm order
                </a>
              ) : null}
            </>
          }
          facts={[
            {
              label: order.quotation ? "Total" : "To collect",
              value: formatPrice(order.total),
            },
            { label: "Ordered", value: formatDateTime(order.createdAt) },
            {
              label: "Delivered",
              value: `${delivered} of ${plural(ordered, "unit")}`,
            },
            {
              label: "Payment",
              value: !invoices.length
                ? "Not invoiced yet"
                : !issued.length
                  ? "Invoice in draft"
                  : due
                    ? `${formatPrice(due)} due`
                    : "Paid",
            },
          ]}
        />
      </div>

      <DealFlowPanel
        anchor={{ order: order.id }}
        className="mb-5"
        skip={["/admin/deliveries/new", "/admin/invoices/new"]}
      />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 space-y-5">
          <Panel title="Items">
            <ul className="-mt-2 divide-y divide-border/60">
              {order.items.map((i) => {
                const name = shownItem(i);
                const sent = sentOf(i, ["DELIVERED"]);
                return (
                  <li
                    key={i.id}
                    className="flex items-center gap-3.5 py-3 text-sm"
                  >
                    <NameTile
                      name={name}
                      image={i.product?.images[0]?.url}
                      className="size-12 ring-1 ring-border/70 max-sm:hidden"
                    />
                    <span className="min-w-0 flex-1">
                      {i.product ? (
                        <Link
                          href={`/product/${i.product.slug}`}
                          target="_blank"
                          className="font-semibold underline-offset-4 hover:text-primary hover:underline"
                        >
                          {name}
                        </Link>
                      ) : (
                        <span className="font-semibold">{name}</span>
                      )}
                      <span className="mt-0.5 block text-[13px] text-muted-foreground tabular-nums">
                        {i.sku ? `SKU ${i.sku} · ` : ""}
                        {i.quantity} × {formatPrice(i.unitPrice)}
                        {hasChallans ? (
                          <>
                            {" · "}
                            <span
                              className={
                                sent >= i.quantity
                                  ? "font-medium text-emerald-700"
                                  : undefined
                              }
                            >
                              {sent >= i.quantity
                                ? "delivered"
                                : `${sent} of ${i.quantity} delivered`}
                            </span>
                          </>
                        ) : null}
                      </span>
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums">
                      {formatPrice(i.lineTotal)}
                    </span>
                  </li>
                );
              })}
            </ul>
            <dl className="mt-1 ml-auto max-w-sm space-y-2 border-t border-border/60 pt-4 text-sm tabular-nums">
              {sums.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
              <div className="flex items-baseline justify-between gap-4 border-t border-border/60 pt-3 font-semibold">
                <dt>{order.quotation ? "Total" : "To collect"}</dt>
                <dd className="font-heading text-lg">
                  {formatPrice(order.total)}
                </dd>
              </div>
            </dl>
          </Panel>

          {order.deliveries.length ? (
            <Panel
              title="Deliveries"
              className="print:hidden"
              bodyClassName="p-2"
              description={
                leftToSend
                  ? `${plural(leftToSend, "unit")} not on a challan yet`
                  : "Every unit is on a challan"
              }
            >
              <DocRows>
                {order.deliveries.map((d) => (
                  <DocRow
                    key={d.id}
                    href={`/admin/deliveries/${d.id}`}
                    title={d.number}
                    note={`${formatDay(d.date)} · ${plural(
                      d.items.reduce((n, i) => n + i.quantity, 0),
                      "unit",
                    )}`}
                  >
                    <StatusBadge
                      status={d.status}
                      label={deliveryStatusName[d.status]}
                    />
                  </DocRow>
                ))}
              </DocRows>
            </Panel>
          ) : null}

          {order.invoices.length ? (
            <Panel
              title="Invoices"
              className="print:hidden"
              bodyClassName="p-2"
            >
              <DocRows>
                {order.invoices.map((inv) => {
                  const st = invoiceState(inv.status, inv.dueDate);
                  const left = inv.status === "DRAFT" ? 0 : invoiceDue(inv);
                  return (
                    <DocRow
                      key={inv.id}
                      href={`/admin/invoices/${inv.id}`}
                      title={inv.number}
                      note={
                        left
                          ? `${formatPrice(left)} due ${formatDay(inv.dueDate)}`
                          : null
                      }
                    >
                      <StatusBadge status={st} label={invoiceStatusName[st]} />
                      <span className="font-semibold tabular-nums">
                        {formatPrice(inv.total)}
                      </span>
                    </DocRow>
                  );
                })}
              </DocRows>
            </Panel>
          ) : null}

          <Panel title="Notes and activity" className="print:hidden">
            <NoteForm subject="ORDER" id={order.id} />
            <div className="mt-6 border-t border-border/60 pt-6">
              <Timeline
                entries={activities}
                created={
                  order.quotation
                    ? undefined
                    : {
                        at: order.createdAt,
                        label: "Order placed on the website",
                      }
                }
              />
            </div>
          </Panel>
        </div>

        <div className="min-w-0 space-y-5">
          {next.length ? (
            <Panel id="status" title="Status" className="print:hidden">
              <StatusButtons
                kind="order"
                id={order.id}
                options={next.map((s) => ({
                  value: s,
                  label:
                    s === "PENDING" && order.status === "CANCELLED"
                      ? "Reopen"
                      : s === "PENDING"
                        ? "Back to pending"
                        : statusAction[s],
                  danger: s === "CANCELLED",
                  main: s === "CONFIRMED",
                }))}
              />
            </Panel>
          ) : null}

          {order.quotation ? (
            <PoPanel
              quotationId={order.quotation.id}
              po={toPo(order.quotation.customerPo)}
              canDelete={staff.role === "ADMIN"}
            />
          ) : null}

          <Panel title="Deliver to">
            <Facts
              items={[
                {
                  label: "Address",
                  value: (
                    <span className="whitespace-pre-line">{order.address}</span>
                  ),
                },
                { label: "Area", value: order.area },
                { label: "District", value: order.district },
                { label: "Zone", value: zoneLabel },
                {
                  label: "Customer note",
                  value: order.notes ? (
                    <span className="whitespace-pre-line">{order.notes}</span>
                  ) : null,
                },
              ]}
            />
          </Panel>

          <Panel
            title="Customer"
            actions={
              order.customerId ? (
                <Link
                  href={`/admin/customers/${order.customerId}`}
                  className="rounded text-[13px] font-medium text-muted-foreground underline-offset-4 hover:text-primary hover:underline print:hidden"
                >
                  Customer record
                </Link>
              ) : null
            }
          >
            <Facts
              items={[
                { label: "Name", value: order.name },
                { label: "Company", value: order.company },
                {
                  label: "Phone",
                  value: (
                    <a
                      href={`tel:${order.phone}`}
                      className="tabular-nums hover:text-primary"
                    >
                      {formatPhone(order.phone)}
                    </a>
                  ),
                },
                {
                  label: "Email",
                  value: order.email ? (
                    <a
                      href={`mailto:${order.email}`}
                      className="hover:text-primary"
                    >
                      {order.email}
                    </a>
                  ) : null,
                },
                {
                  label: "Quotation",
                  value: order.quotation ? (
                    <Link
                      href={`/admin/quotations/${order.quotation.id}`}
                      className="tabular-nums hover:text-primary hover:underline"
                    >
                      {order.quotation.number}
                    </Link>
                  ) : null,
                },
              ]}
            />
          </Panel>

          <DealCostsPanel orderId={order.id} cancelled={!live} />
          <DealProfitPanel orderId={order.id} />

          {others.length ? (
            <Panel
              title="Other orders from this number"
              className="print:hidden"
              bodyClassName="p-2"
            >
              <DocRows>
                {others.map((o) => (
                  <DocRow
                    key={o.id}
                    href={`/admin/orders/${o.id}`}
                    title={o.number}
                    note={`${formatDay(dhakaToday(o.createdAt))} · ${formatPrice(o.total)}`}
                  >
                    <StatusBadge
                      status={o.status}
                      label={orderStatusName[o.status]}
                    />
                  </DocRow>
                ))}
              </DocRows>
            </Panel>
          ) : null}
        </div>
      </div>
    </div>
  );
}
