// src/app/(dashboard)/admin/customers/[id]/page.tsx
// One customer: follow-up reminder, quotations, orders and quote requests, notes, and
// their contact details.

import {
  Banknote,
  BellRing,
  Building2,
  ChevronDown,
  ClipboardCheck,
  FilePlus2,
  FileSignature,
  FileText,
  Mail,
  MessageCircle,
  MessagesSquare,
  Phone,
  ReceiptText,
  ShoppingBag,
  Truck,
  Undo2,
  UserRound,
  Users,
  Wallet,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { type ReactNode, Suspense } from "react";
import {
  ContactPersons,
  CustomerDetailsForm,
  FollowUpPanel,
} from "@/components/admin/customer-forms";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { NoteForm } from "@/components/admin/record-forms";
import { btn, primary, successNotice } from "@/components/admin/styles";
import { Timeline } from "@/components/admin/timeline";
import {
  DetailList,
  PageHeader,
  Panel,
  StatusBadge,
} from "@/components/admin/ui";
import { getCustomer } from "@/lib/admin/customers";
import { followUpStatus } from "@/lib/admin/follow-up";
import {
  formatAgo,
  formatDateTime,
  formatPhone,
  whatsappTo,
} from "@/lib/admin/format";
import {
  deliveryStatusName,
  invoiceState,
  invoiceStatusName,
  leadStatusName,
  orderStatusName,
  paymentTermName,
  quotationState,
  quotationStatusName,
} from "@/lib/admin/labels";
import { getActivities } from "@/lib/admin/queries";
import { formatCount, formatPrice } from "@/lib/catalog/format";
import { poFileHref } from "@/lib/customer-po/po";
import { invoiceDue } from "@/lib/invoices/terms";
import { formatDay, formatDhakaDay } from "@/lib/quotations/dates";
import { cn } from "@/lib/utils";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const metadata: Metadata = { title: "Customer" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function CustomerPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <CustomerView {...props} />
    </Suspense>
  );
}

/** A compact list of linked records with a status on the right. */
function RecordList({
  rows,
  empty,
}: {
  rows: {
    key: string;
    href: string;
    title: string;
    sub: ReactNode;
    right: ReactNode;
  }[];
  empty: string;
}) {
  if (!rows.length)
    return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="-my-2 divide-y">
      {rows.map((r) => (
        <li
          key={r.key}
          className="relative flex items-center justify-between gap-4 py-2.5"
        >
          <div className="min-w-0">
            <Link
              href={r.href}
              className="font-mono text-[13px] font-semibold text-primary after:absolute after:inset-0 hover:underline"
            >
              {r.title}
            </Link>
            <p className="truncate text-xs text-muted-foreground">{r.sub}</p>
          </div>
          <div className="flex shrink-0 items-center gap-3 text-sm">
            {r.right}
          </div>
        </li>
      ))}
    </ul>
  );
}

async function CustomerView({ params, searchParams }: Props) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const [c, activities, sp] = await Promise.all([
    getCustomer(id),
    getActivities("CUSTOMER", id),
    searchParams,
  ]);
  if (!c) notFound();
  const now = new Date();
  const follow = c.followUpAt ? followUpStatus(c.followUpAt, now) : null;
  const title = c.company || c.name;

  return (
    <div className="mx-auto max-w-6xl">
      {sp.existing ? (
        <p className={successNotice}>
          This number is already on file, so here is that customer.
        </p>
      ) : null}
      <PageHeader
        back={{ href: "/admin/customers", label: "Customers" }}
        title={title}
        description={
          <>
            {c.company
              ? `${c.name}${c.designation ? `, ${c.designation}` : ""} · `
              : ""}
            {formatPhone(c.phone)} · customer since{" "}
            {formatDhakaDay(c.createdAt)}
          </>
        }
        actions={
          <>
            <a href={`tel:${c.phone}`} className={btn}>
              <Phone className="size-4" aria-hidden="true" />
              Call
            </a>
            <a
              href={whatsappTo(
                c.phone,
                `Hello ${c.name}, this is SIRC Engineering.`,
              )}
              target="_blank"
              rel="noopener noreferrer"
              className={btn}
            >
              <MessageCircle className="size-4" aria-hidden="true" />
              WhatsApp
            </a>
            {c.email ? (
              <a href={`mailto:${c.email}`} className={btn}>
                <Mail className="size-4" aria-hidden="true" />
                Email
              </a>
            ) : null}
            <details className="group relative">
              <summary className={cn(primary, "cursor-pointer list-none")}>
                <FilePlus2 className="size-4" aria-hidden="true" />
                New transaction
                <ChevronDown
                  className="size-4 transition-transform group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <div className="absolute right-0 z-30 mt-1.5 w-56 overflow-hidden rounded-xl border bg-background p-1 shadow-xl">
                {(
                  [
                    [`/admin/leads/new?customer=${c.id}`, "Lead", FileText],
                    [
                      `/admin/quotations/new?customer=${c.id}`,
                      "Quotation",
                      FileSignature,
                    ],
                    [
                      `/admin/invoices/new?customer=${c.id}`,
                      "Invoice",
                      ReceiptText,
                    ],
                    [
                      `/admin/payments/new?customer=${c.id}`,
                      "Payment received",
                      Banknote,
                    ],
                  ] as const
                ).map(([href, label, Icon]) => (
                  <Link
                    key={href}
                    href={href}
                    className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm hover:bg-muted"
                  >
                    <Icon
                      className="size-4 text-muted-foreground"
                      aria-hidden="true"
                    />
                    {label}
                  </Link>
                ))}
              </div>
            </details>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-6">
          <Panel
            title="Follow-up"
            icon={BellRing}
            description="A reminder to get back to this customer. It shows on the overview and in the menu on the day."
          >
            <FollowUpPanel
              id={c.id}
              date={follow?.day ?? null}
              note={c.followUpNote}
              dueLabel={follow?.label ?? null}
              overdue={follow?.overdue ?? false}
            />
          </Panel>

          <Panel
            title="Quotations"
            icon={FileSignature}
            actions={
              <Link
                href={`/admin/quotations/new?customer=${c.id}`}
                className="text-sm font-medium text-primary hover:underline"
              >
                New
              </Link>
            }
          >
            <RecordList
              empty="No quotations yet."
              rows={c.quotations.map((q) => {
                const state = quotationState(q.status, q.validUntil);
                return {
                  key: q.id,
                  href: `/admin/quotations/${q.id}`,
                  title: q.number,
                  sub: `${formatDhakaDay(q.createdAt)} · valid until ${formatDay(q.validUntil)}`,
                  right: (
                    <>
                      <span className="font-medium tabular-nums">
                        {formatPrice(q.total)}
                      </span>
                      <StatusBadge
                        status={state}
                        label={quotationStatusName[state]}
                      />
                    </>
                  ),
                };
              })}
            />
          </Panel>

          {c.purchaseOrders.length ? (
            <Panel
              title="Purchase orders"
              icon={ClipboardCheck}
              description="Received from this customer, and how far each one has come."
            >
              <ul className="-my-2 divide-y">
                {c.purchaseOrders.map((po) => (
                  <li key={po.id} className="space-y-2 py-3">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                      <p className="min-w-0">
                        <Link
                          href={
                            po.order
                              ? `/admin/orders/${po.order.id}`
                              : `/admin/quotations/${po.quotation.id}`
                          }
                          className="font-mono text-[13px] font-semibold text-primary hover:underline"
                        >
                          {po.number}
                        </Link>
                        <span className="ml-2 text-xs text-muted-foreground">
                          {formatDay(po.date)} ·{" "}
                          <Link
                            href={`/admin/quotations/${po.quotation.id}`}
                            className="hover:text-primary hover:underline"
                          >
                            {po.quotation.number}
                          </Link>
                        </span>
                      </p>
                      {po.fileName ? (
                        <a
                          href={poFileHref(po.id)}
                          target="_blank"
                          rel="noopener"
                          className="text-xs font-medium text-primary hover:underline"
                        >
                          Open PO
                        </a>
                      ) : (
                        <span className="text-xs text-amber-700">
                          No copy uploaded
                        </span>
                      )}
                    </div>
                    <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-5">
                      {(
                        [
                          ["PO amount", formatPrice(po.total)],
                          ["Delivered", `${po.delivered} of ${po.ordered}`],
                          ["Invoiced", formatPrice(po.invoiced)],
                          ["Received", formatPrice(po.received)],
                          ["Due", formatPrice(po.due)],
                        ] as const
                      ).map(([label, value]) => (
                        <div key={label}>
                          <dt className="text-xs text-muted-foreground">
                            {label}
                          </dt>
                          <dd className="font-medium tabular-nums">{value}</dd>
                        </div>
                      ))}
                    </dl>
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}

          <Panel
            title="Invoices"
            icon={ReceiptText}
            actions={
              <Link
                href={`/admin/invoices/new?customer=${c.id}`}
                className="text-sm font-medium text-primary hover:underline"
              >
                New
              </Link>
            }
          >
            <RecordList
              empty="No invoices yet."
              rows={c.invoices.map((inv) => {
                const st = invoiceState(inv.status, inv.dueDate);
                const due = invoiceDue(inv);
                return {
                  key: inv.id,
                  href: `/admin/invoices/${inv.id}`,
                  title: inv.number,
                  sub: `${formatDay(inv.invoiceDate)} · due ${formatDay(inv.dueDate)}${due > 0 && due < inv.total ? ` · ${formatPrice(due)} left` : ""}`,
                  right: (
                    <>
                      <span className="font-medium tabular-nums">
                        {formatPrice(inv.total)}
                      </span>
                      <StatusBadge status={st} label={invoiceStatusName[st]} />
                    </>
                  ),
                };
              })}
            />
          </Panel>

          <Panel
            title="Payments received"
            icon={Wallet}
            actions={
              <Link
                href={`/admin/payments/new?customer=${c.id}`}
                className="text-sm font-medium text-primary hover:underline"
              >
                Record
              </Link>
            }
          >
            <RecordList
              empty="No payments yet."
              rows={c.payments.map((p) => ({
                key: p.id,
                href: `/admin/payments/${p.id}`,
                title: p.number,
                sub: `${formatDay(p.date)} · ${p.mode}`,
                right: (
                  <span className="font-medium tabular-nums">
                    {formatPrice(p.amount)}
                  </span>
                ),
              }))}
            />
          </Panel>

          {c.deliveries.length ? (
            <Panel title="Deliveries" icon={Truck}>
              <RecordList
                empty="No deliveries yet."
                rows={c.deliveries.map((d) => ({
                  key: d.id,
                  href: `/admin/deliveries/${d.id}`,
                  title: d.number,
                  sub: `${formatDay(d.date)} · order ${d.order.number} · ${d.items.reduce((n, i) => n + i.quantity, 0)} units`,
                  right: (
                    <StatusBadge
                      status={d.status}
                      label={deliveryStatusName[d.status]}
                    />
                  ),
                }))}
              />
            </Panel>
          ) : null}

          <Panel title="Sales orders" icon={ShoppingBag}>
            <RecordList
              empty="No orders yet."
              rows={c.orders.map((o) => ({
                key: o.id,
                href: `/admin/orders/${o.id}`,
                title: o.number,
                sub: `${formatDhakaDay(o.createdAt)} · ${o._count.items} ${o._count.items === 1 ? "item" : "items"}`,
                right: (
                  <>
                    <span className="font-medium tabular-nums">
                      {formatPrice(o.total)}
                    </span>
                    <StatusBadge
                      status={o.status}
                      label={orderStatusName[o.status]}
                    />
                  </>
                ),
              }))}
            />
          </Panel>

          <Panel title="Leads" icon={FileText}>
            <RecordList
              empty="No leads."
              rows={c.quoteRequests.map((r) => {
                const more = r._count.items - r.items.length;
                return {
                  key: r.id,
                  href: `/admin/leads/${r.id}`,
                  title: r.reference,
                  sub: [
                    formatDhakaDay(r.createdAt),
                    r.items[0]
                      ? `${r.items[0].productName}${more > 0 ? ` +${more} more` : ""}`
                      : "General enquiry",
                  ].join(" · "),
                  right: (
                    <StatusBadge
                      status={r.status}
                      label={leadStatusName[r.status]}
                    />
                  ),
                };
              })}
            />
          </Panel>

          <Panel
            title="Customer details"
            icon={Building2}
            description="Printed on quotations and invoices. The mobile number links website orders and leads to this customer."
          >
            <CustomerDetailsForm
              id={c.id}
              values={{
                type: c.type,
                phone: c.phone,
                name: c.name,
                designation: c.designation,
                company: c.company,
                email: c.email,
                workPhone: c.workPhone,
                website: c.website,
                taxId: c.taxId,
                city: c.city,
                address: c.address,
                shippingAddress: c.shippingAddress,
                paymentTermDays: c.paymentTermDays,
                remarks: c.remarks,
              }}
            />
          </Panel>

          <Panel title="Notes and history" icon={MessagesSquare}>
            <NoteForm subject="CUSTOMER" id={c.id} />
            <div className="mt-6 border-t pt-6">
              <Timeline
                entries={activities}
                created={
                  activities.some((a) => a.action === "created")
                    ? undefined
                    : { at: c.createdAt, label: "First order or lead" }
                }
              />
            </div>
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Receivables" icon={Wallet}>
            <dl className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border bg-muted/20 px-3 py-2.5">
                <dt className="text-xs text-muted-foreground">Outstanding</dt>
                <dd
                  className={cn(
                    "mt-0.5 font-heading text-lg font-semibold tabular-nums",
                    c.balance.outstanding > 0 && "text-primary",
                  )}
                >
                  {formatPrice(c.balance.outstanding)}
                </dd>
              </div>
              <div className="rounded-xl border bg-muted/20 px-3 py-2.5">
                <dt className="text-xs text-muted-foreground">
                  Unused credits
                </dt>
                <dd className="mt-0.5 font-heading text-lg font-semibold tabular-nums">
                  {formatPrice(c.balance.unusedCredit)}
                </dd>
              </div>
            </dl>
            {c.balance.outstanding > 0 ? (
              <Link
                href={`/admin/payments/new?customer=${c.id}`}
                className={cn(btn, "mt-3 w-full justify-center")}
              >
                <Banknote className="size-4" aria-hidden="true" />
                Record payment
              </Link>
            ) : null}
            {c.balance.unusedCredit > 0 ? (
              <Link
                href={`/admin/refunds/new?customer=${c.id}`}
                className={cn(btn, "mt-2 w-full justify-center")}
              >
                <Undo2 className="size-4" aria-hidden="true" />
                Refund the unused credit
              </Link>
            ) : null}
          </Panel>

          <Panel title="Summary" icon={UserRound}>
            <DetailList
              items={[
                {
                  label: "Bought",
                  value: `${formatPrice(c.delivered.total)} (${formatCount(c.delivered.count)} delivered)`,
                },
                { label: "Orders", value: formatCount(c.orders.length) },
                {
                  label: "Quotations",
                  value: formatCount(c.quotations.length),
                },
                { label: "Invoices", value: formatCount(c.invoices.length) },
                {
                  label: "Leads",
                  value: formatCount(c.quoteRequests.length),
                },
                ...(c.taxId ? [{ label: "Company ID", value: c.taxId }] : []),
                {
                  label: "Payment terms",
                  value: paymentTermName(c.paymentTermDays),
                },
                {
                  label: "Last contact",
                  value: (
                    <time
                      dateTime={c.lastSeenAt.toISOString()}
                      title={formatDateTime(c.lastSeenAt)}
                    >
                      {formatAgo(c.lastSeenAt, now.getTime())}
                    </time>
                  ),
                },
              ]}
            />
          </Panel>
          <Panel
            title="Contact persons"
            icon={Users}
            description={
              c.contacts.length
                ? "Orders and leads from their mobiles come here too."
                : undefined
            }
          >
            <ContactPersons
              customerId={c.id}
              contacts={c.contacts}
              canDelete={c.canDelete}
            />
          </Panel>
        </div>
      </div>
    </div>
  );
}
