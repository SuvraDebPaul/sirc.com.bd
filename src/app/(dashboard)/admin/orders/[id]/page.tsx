// src/app/(dashboard)/admin/orders/[id]/page.tsx

import { MessageCircle, Phone, ReceiptText, Truck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DealCostsPanel, DealProfitPanel } from "@/components/admin/deal-costs";
import { DealFlowPanel } from "@/components/admin/deal-flow";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { PoPanel } from "@/components/admin/po-panel";
import {
  NoteForm,
  PrintButton,
  StatusButtons,
} from "@/components/admin/record-forms";
import { Timeline } from "@/components/admin/timeline";
import {
  DetailList,
  PageHeader,
  Panel,
  StatusBadge,
} from "@/components/admin/ui";
import { deliveryAreaLabel } from "@/config/commerce";
import { formatDateTime, formatPhone, whatsappTo } from "@/lib/admin/format";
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
import { toPo } from "@/lib/customer-po/po";
import { formatDay } from "@/lib/quotations/dates";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Order" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function OrderPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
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

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        section="/admin/orders/x"
        back={{ href: "/admin/orders", label: "Sales orders" }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span className="font-mono">{order.number}</span>
            <StatusBadge
              status={order.status}
              label={orderStatusName[order.status]}
            />
          </span>
        }
        description={
          order.quotation
            ? `Created ${formatDateTime(order.createdAt)} from quotation ${order.quotation.number}`
            : `Placed on the website ${formatDateTime(order.createdAt)} · Cash on delivery`
        }
        actions={
          <>
            <a
              href={`tel:${order.phone}`}
              className="inline-flex h-9 items-center gap-2 rounded-lg border bg-background px-3 text-sm font-medium hover:bg-muted"
            >
              <Phone className="size-4" aria-hidden="true" />
              Call
            </a>
            <a
              href={whatsappTo(
                order.phone,
                `Hello ${order.name}, this is SIRC Engineering about your order ${order.number}.`,
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-9 items-center gap-2 rounded-lg border bg-background px-3 text-sm font-medium hover:bg-muted"
            >
              <MessageCircle className="size-4" aria-hidden="true" />
              WhatsApp
            </a>
            {order.status !== "CANCELLED" && leftToSend > 0 ? (
              <Link
                href={`/admin/deliveries/new?order=${order.id}`}
                className="inline-flex h-9 items-center gap-2 rounded-lg border bg-background px-3 text-sm font-medium hover:bg-muted"
              >
                <Truck className="size-4" aria-hidden="true" />
                {hasChallans ? "Deliver the rest" : "Create delivery challan"}
              </Link>
            ) : null}
            {order.status !== "CANCELLED" ? (
              <Link
                href={`/admin/invoices/new?order=${order.id}`}
                className="inline-flex h-9 items-center gap-2 rounded-lg border bg-background px-3 text-sm font-medium hover:bg-muted"
              >
                <ReceiptText className="size-4" aria-hidden="true" />
                {order.invoices.length ? "Another invoice" : "Create invoice"}
              </Link>
            ) : null}
            <PrintButton />
          </>
        }
      />

      <DealFlowPanel anchor={{ order: order.id }} className="mb-6" />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-6">
          {order.deliveries.length ? (
            <Panel
              title="Deliveries"
              icon={Truck}
              className="print:hidden"
              description={
                leftToSend
                  ? `${leftToSend} unit${leftToSend === 1 ? "" : "s"} not on a challan yet`
                  : "Every unit is on a challan"
              }
            >
              <ul className="divide-y">
                {order.deliveries.map((d) => (
                  <li
                    key={d.id}
                    className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0"
                  >
                    <Link
                      href={`/admin/deliveries/${d.id}`}
                      className="font-mono text-[13px] font-semibold text-primary hover:underline"
                    >
                      {d.number}
                    </Link>
                    <span className="text-sm text-muted-foreground">
                      {formatDay(d.date)} ·{" "}
                      {d.items.reduce((n, i) => n + i.quantity, 0)} units
                    </span>
                    <StatusBadge
                      status={d.status}
                      label={deliveryStatusName[d.status]}
                    />
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}
          {order.invoices.length ? (
            <Panel title="Invoices" icon={ReceiptText} className="print:hidden">
              <ul className="divide-y">
                {order.invoices.map((inv) => {
                  const st = invoiceState(inv.status, inv.dueDate);
                  return (
                    <li
                      key={inv.id}
                      className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0"
                    >
                      <Link
                        href={`/admin/invoices/${inv.id}`}
                        className="font-mono text-[13px] font-semibold text-primary hover:underline"
                      >
                        {inv.number}
                      </Link>
                      <span className="text-sm tabular-nums">
                        {formatPrice(inv.total)}
                      </span>
                      <StatusBadge status={st} label={invoiceStatusName[st]} />
                    </li>
                  );
                })}
              </ul>
            </Panel>
          ) : null}

          <Panel title="Status" className="print:hidden">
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
                      : orderStatusName[s],
                danger: s === "CANCELLED",
              }))}
            />
          </Panel>

          <Panel title="Items" bodyClassName="p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[28rem] text-sm">
                <thead className="border-b bg-muted/40 text-left text-xs tracking-wide text-muted-foreground uppercase">
                  <tr>
                    <th scope="col" className="px-5 py-2.5 font-medium">
                      Product
                    </th>
                    <th
                      scope="col"
                      className="px-3 py-2.5 text-right font-medium"
                    >
                      Price
                    </th>
                    <th
                      scope="col"
                      className="px-3 py-2.5 text-right font-medium"
                    >
                      Qty
                    </th>
                    {hasChallans ? (
                      <th
                        scope="col"
                        className="px-3 py-2.5 text-right font-medium"
                      >
                        Delivered
                      </th>
                    ) : null}
                    <th
                      scope="col"
                      className="px-5 py-2.5 text-right font-medium"
                    >
                      Total
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {order.items.map((i) => (
                    <tr key={i.id}>
                      <td className="px-5 py-3">
                        {i.product ? (
                          <Link
                            href={`/product/${i.product.slug}`}
                            target="_blank"
                            className="font-medium hover:text-primary hover:underline"
                          >
                            {i.productName}
                          </Link>
                        ) : (
                          <span className="font-medium">{i.productName}</span>
                        )}
                        {i.sku ? (
                          <span className="block text-xs text-muted-foreground">
                            SKU {i.sku}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        {formatPrice(i.unitPrice)}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        {i.quantity}
                      </td>
                      {hasChallans ? (
                        <td className="px-3 py-3 text-right tabular-nums">
                          <span
                            className={
                              sentOf(i, ["DELIVERED"]) >= i.quantity
                                ? "font-medium text-emerald-700"
                                : "text-muted-foreground"
                            }
                          >
                            {sentOf(i, ["DELIVERED"])}
                          </span>
                        </td>
                      ) : null}
                      <td className="px-5 py-3 text-right font-medium tabular-nums">
                        {formatPrice(i.lineTotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t text-right tabular-nums">
                  <tr>
                    <td
                      colSpan={hasChallans ? 4 : 3}
                      className="px-3 pt-3 text-muted-foreground"
                    >
                      Subtotal
                    </td>
                    <td className="px-5 pt-3">{formatPrice(order.subtotal)}</td>
                  </tr>
                  {order.discount ? (
                    <tr>
                      <td
                        colSpan={hasChallans ? 4 : 3}
                        className="px-3 pt-1 text-muted-foreground"
                      >
                        Discount
                      </td>
                      <td className="px-5 pt-1">
                        −{formatPrice(order.discount)}
                      </td>
                    </tr>
                  ) : null}
                  <tr>
                    <td
                      colSpan={hasChallans ? 4 : 3}
                      className="px-3 pt-1 text-muted-foreground"
                    >
                      Delivery ({zoneLabel})
                    </td>
                    <td className="px-5 pt-1">
                      {order.deliveryFee
                        ? formatPrice(order.deliveryFee)
                        : "Free"}
                    </td>
                  </tr>
                  {order.vatAmount ? (
                    <tr>
                      <td
                        colSpan={hasChallans ? 4 : 3}
                        className="px-3 pt-1 text-muted-foreground"
                      >
                        VAT
                      </td>
                      <td className="px-5 pt-1">
                        {formatPrice(order.vatAmount)}
                      </td>
                    </tr>
                  ) : null}
                  {order.aitAmount ? (
                    <tr>
                      <td
                        colSpan={hasChallans ? 4 : 3}
                        className="px-3 pt-1 text-muted-foreground"
                      >
                        AIT
                      </td>
                      <td className="px-5 pt-1">
                        {formatPrice(order.aitAmount)}
                      </td>
                    </tr>
                  ) : null}
                  {order.adjustment ? (
                    <tr>
                      <td
                        colSpan={hasChallans ? 4 : 3}
                        className="px-3 pt-1 text-muted-foreground"
                      >
                        Adjustment
                      </td>
                      <td className="px-5 pt-1">
                        {order.adjustment < 0 ? "−" : ""}
                        {formatPrice(Math.abs(order.adjustment))}
                      </td>
                    </tr>
                  ) : null}
                  <tr className="text-base font-semibold">
                    <td
                      colSpan={hasChallans ? 4 : 3}
                      className="px-3 pt-2 pb-4"
                    >
                      {order.quotation ? "Total" : "To collect"}
                    </td>
                    <td className="px-5 pt-2 pb-4">
                      {formatPrice(order.total)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </Panel>

          <Panel title="Activity" className="print:hidden">
            <NoteForm subject="ORDER" id={order.id} />
            <div className="mt-6 border-t pt-6">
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

        <div className="space-y-6">
          {order.quotation ? (
            <PoPanel
              quotationId={order.quotation.id}
              po={toPo(order.quotation.customerPo)}
              canDelete={staff.role === "ADMIN"}
            />
          ) : null}
          <DealCostsPanel
            orderId={order.id}
            cancelled={order.status === "CANCELLED"}
          />
          <DealProfitPanel orderId={order.id} />
          <Panel
            title="Customer"
            className="print:shadow-none"
            actions={
              order.customerId ? (
                <Link
                  href={`/admin/customers/${order.customerId}`}
                  className="text-sm font-medium text-primary hover:underline print:hidden"
                >
                  Customer record
                </Link>
              ) : null
            }
          >
            <DetailList
              items={[
                {
                  label: "Quotation",
                  value: order.quotation ? (
                    <Link
                      href={`/admin/quotations/${order.quotation.id}`}
                      className="font-mono text-[13px] hover:text-primary hover:underline"
                    >
                      {order.quotation.number}
                    </Link>
                  ) : null,
                },
                { label: "Name", value: order.name },
                { label: "Company", value: order.company },
                {
                  label: "Phone",
                  value: (
                    <a
                      href={`tel:${order.phone}`}
                      className="hover:text-primary"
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
              ]}
            />
          </Panel>
          <Panel title="Delivery">
            <DetailList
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
                { label: "Customer note", value: order.notes },
              ]}
            />
          </Panel>
          {others.length ? (
            <Panel
              title="Other orders from this number"
              className="print:hidden"
            >
              <ul className="space-y-2 text-sm">
                {others.map((o) => (
                  <li
                    key={o.id}
                    className="flex items-center justify-between gap-2"
                  >
                    <Link
                      href={`/admin/orders/${o.id}`}
                      className="font-mono text-[13px] text-primary hover:underline"
                    >
                      {o.number}
                    </Link>
                    <span className="flex items-center gap-2">
                      <span className="tabular-nums">
                        {formatPrice(o.total)}
                      </span>
                      <StatusBadge
                        status={o.status}
                        label={orderStatusName[o.status]}
                      />
                    </span>
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}
        </div>
      </div>
    </div>
  );
}
