// src/app/(dashboard)/admin/orders/[id]/page.tsx

import { MessageCircle, Phone } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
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
import { orderNext, orderStatusName } from "@/lib/admin/labels";
import { getActivities, getOrder, otherOrdersFor } from "@/lib/admin/queries";
import { formatPrice } from "@/lib/catalog/format";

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

  const [activities, others] = await Promise.all([
    getActivities("ORDER", order.id),
    otherOrdersFor(order.phone, order.id),
  ]);
  const zoneLabel = deliveryAreaLabel(order.deliveryZone);
  const next = orderNext[order.status];

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        section="/admin/orders/x"
        back={{ href: "/admin/orders", label: "Orders" }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span className="font-mono">{order.number}</span>
            <StatusBadge
              status={order.status}
              label={orderStatusName[order.status]}
            />
          </span>
        }
        description={`Placed ${formatDateTime(order.createdAt)} · Cash on delivery`}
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
            <PrintButton />
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-6">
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
                      <td className="px-5 py-3 text-right font-medium tabular-nums">
                        {formatPrice(i.lineTotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t text-right tabular-nums">
                  <tr>
                    <td colSpan={3} className="px-3 pt-3 text-muted-foreground">
                      Subtotal
                    </td>
                    <td className="px-5 pt-3">{formatPrice(order.subtotal)}</td>
                  </tr>
                  <tr>
                    <td colSpan={3} className="px-3 pt-1 text-muted-foreground">
                      Delivery ({zoneLabel})
                    </td>
                    <td className="px-5 pt-1">
                      {order.deliveryFee
                        ? formatPrice(order.deliveryFee)
                        : "Free"}
                    </td>
                  </tr>
                  <tr className="text-base font-semibold">
                    <td colSpan={3} className="px-3 pt-2 pb-4">
                      To collect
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
                created={{
                  at: order.createdAt,
                  label: "Order placed on the website",
                }}
              />
            </div>
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Customer">
            <DetailList
              items={[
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
