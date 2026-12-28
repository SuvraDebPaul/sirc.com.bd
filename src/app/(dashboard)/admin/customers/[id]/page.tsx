// src/app/(dashboard)/admin/customers/[id]/page.tsx
// One customer: what they owe, their purchase orders and documents, the follow-up reminder,
// their details and contact persons, and the notes.

import { Banknote, Mail, MessageCircle, Phone, Undo2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ActionMenu } from "@/components/admin/action-menu";
import {
  ContactPersons,
  EditCustomerButton,
  FollowUpPanel,
} from "@/components/admin/customer-forms";
import { DocTab } from "@/components/admin/doc-rows";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { NoteForm } from "@/components/admin/record-forms";
import {
  Facts,
  heroButton,
  heroPrimary,
  RecordHero,
} from "@/components/admin/record-hero";
import { RecordTabs } from "@/components/admin/record-tabs";
import { successNotice } from "@/components/admin/styles";
import { Timeline } from "@/components/admin/timeline";
import { hrefWith, Panel, Pill, StatusBadge } from "@/components/admin/ui";
import { getCustomer } from "@/lib/admin/customers";
import { followUpStatus } from "@/lib/admin/follow-up";
import {
  customerMessage,
  formatAgo,
  formatDateTime,
  formatPhone,
  whatsappTo,
} from "@/lib/admin/format";
import {
  customerState,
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
import { formatPrice } from "@/lib/catalog/format";
import { shownItem } from "@/lib/catalog/naming";
import { poFileHref } from "@/lib/customer-po/po";
import { invoiceDue } from "@/lib/invoices/terms";
import {
  dayOf,
  dhakaToday,
  formatDay,
  formatDhakaDay,
} from "@/lib/quotations/dates";
import {
  equipmentName,
  repairStage,
  stageName,
  stageTone,
} from "@/lib/repairs/repairs";
import { getPaymentTerms } from "@/lib/settings";
import { plural } from "@/lib/todo/todo";
import { warrantyState } from "@/lib/warranty/warranty";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const metadata: Metadata = { title: "Customer" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function CustomerPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton record />}>
      <CustomerView {...props} />
    </Suspense>
  );
}

type Customer = NonNullable<Awaited<ReturnType<typeof getCustomer>>>;

/** How much of a purchase order is done, as a bar. */
const Progress = ({
  label,
  text,
  done,
  of,
}: {
  label: string;
  text: string;
  done: number;
  of: number;
}) => {
  const share = of > 0 ? Math.min(1, done / of) : 0;
  return (
    <div className="min-w-0">
      <p className="flex flex-wrap justify-between gap-x-2 text-[13px]">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-medium tabular-nums">{text}</span>
      </p>
      <span
        aria-hidden="true"
        className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-foreground/[0.07]"
      >
        <span
          className={`block h-full rounded-full ${share === 1 ? "bg-emerald-600" : "bg-[#f47230]"}`}
          style={{ width: `${share * 100}%` }}
        />
      </span>
    </div>
  );
};

type Po = Customer["purchaseOrders"][number];

const poFinished = (po: Po) =>
  po.due <= 0 && po.ordered > 0 && po.delivered >= po.ordered;

const PoList = ({ rows }: { rows: Po[] }) => (
  <ul className="divide-y divide-border/60">
    {rows.map((po) => (
      <li key={po.id} className="py-4 first:pt-0 last:pb-0">
        <div className="flex items-start justify-between gap-4 text-sm">
          <div className="min-w-0">
            <Link
              href={
                po.order
                  ? `/admin/orders/${po.order.id}`
                  : `/admin/quotations/${po.quotation.id}`
              }
              className="font-semibold break-words hover:text-primary hover:underline"
            >
              {po.number}
            </Link>
            <p className="text-[13px] text-muted-foreground tabular-nums">
              {formatDay(po.date)} ·{" "}
              <Link
                href={`/admin/quotations/${po.quotation.id}`}
                className="hover:text-primary hover:underline"
              >
                {po.quotation.number}
              </Link>
              {" · "}
              {po.fileName ? (
                <a
                  href={poFileHref(po.id)}
                  target="_blank"
                  rel="noopener"
                  className="font-medium text-foreground hover:text-primary hover:underline"
                >
                  Open PO
                </a>
              ) : (
                <span className="text-amber-700">No copy uploaded</span>
              )}
            </p>
          </div>
          <p className="shrink-0 text-right tabular-nums">
            <span className="block font-semibold">{formatPrice(po.total)}</span>
            <span className="block text-[13px] text-muted-foreground">
              {po.due > 0 ? `${formatPrice(po.due)} still due` : "Paid"}
            </span>
          </p>
        </div>
        <div className="mt-3 grid gap-x-6 gap-y-3 sm:grid-cols-3">
          <Progress
            label="Delivered"
            text={`${po.delivered} of ${po.ordered}`}
            done={po.delivered}
            of={po.ordered}
          />
          <Progress
            label="Invoiced"
            text={formatPrice(po.invoiced)}
            done={po.invoiced}
            of={po.total}
          />
          <Progress
            label="Received"
            text={formatPrice(po.received)}
            done={po.received}
            of={po.received + po.due}
          />
        </div>
      </li>
    ))}
  </ul>
);

/** The tabs, in the order a sale goes. */
function documentTabs(c: Customer) {
  const all = (path: string) => hrefWith(path, { q: c.phone });
  return [
    {
      key: "leads",
      label: "Leads",
      count: c._count.quoteRequests,
      content: (
        <DocTab
          empty="No leads."
          total={c._count.quoteRequests}
          all={all("/admin/leads")}
          add={{ href: `/admin/leads/new?customer=${c.id}`, label: "New lead" }}
          rows={c.quoteRequests.map((r) => {
            const more = r._count.items - r.items.length;
            return {
              key: r.id,
              href: `/admin/leads/${r.id}`,
              title: r.reference,
              note: `${formatDhakaDay(r.createdAt)} · ${
                r.items[0]
                  ? `${shownItem(r.items[0])}${more > 0 ? ` and ${more} more` : ""}`
                  : "General enquiry"
              }`,
              status: (
                <StatusBadge
                  status={r.status}
                  label={leadStatusName[r.status]}
                />
              ),
            };
          })}
        />
      ),
    },
    {
      key: "quotations",
      label: "Quotations",
      count: c._count.quotations,
      content: (
        <DocTab
          empty="No quotations yet."
          total={c._count.quotations}
          all={all("/admin/quotations")}
          add={{
            href: `/admin/quotations/new?customer=${c.id}`,
            label: "New quotation",
          }}
          rows={c.quotations.map((q) => {
            const state = quotationState(q.status, q.validUntil);
            return {
              key: q.id,
              href: `/admin/quotations/${q.id}`,
              title: q.number,
              note: `${formatDhakaDay(q.createdAt)} · valid until ${formatDay(q.validUntil)}`,
              amount: formatPrice(q.total),
              status: (
                <StatusBadge
                  status={state}
                  label={quotationStatusName[state]}
                />
              ),
            };
          })}
        />
      ),
    },
    {
      key: "orders",
      label: "Sales orders",
      count: c._count.orders,
      content: (
        <DocTab
          empty="No orders yet. An accepted quotation becomes one."
          total={c._count.orders}
          all={all("/admin/orders")}
          rows={c.orders.map((o) => ({
            key: o.id,
            href: `/admin/orders/${o.id}`,
            title: o.number,
            note: `${formatDhakaDay(o.createdAt)} · ${plural(o._count.items, "item")}`,
            amount: formatPrice(o.total),
            status: (
              <StatusBadge
                status={o.status}
                label={orderStatusName[o.status]}
              />
            ),
          }))}
        />
      ),
    },
    {
      key: "deliveries",
      label: "Deliveries",
      count: c._count.deliveries,
      content: (
        <DocTab
          empty="No deliveries yet. They're made from a sales order."
          total={c._count.deliveries}
          all={all("/admin/deliveries")}
          rows={c.deliveries.map((d) => ({
            key: d.id,
            href: `/admin/deliveries/${d.id}`,
            title: d.number,
            note: `${formatDay(d.date)} · ${d.order?.number ?? "After repair"} · ${plural(
              d.items.reduce((n, i) => n + i.quantity, 0),
              "unit",
            )}`,
            status: (
              <StatusBadge
                status={d.status}
                label={deliveryStatusName[d.status]}
              />
            ),
          }))}
        />
      ),
    },
    {
      key: "invoices",
      label: "Invoices",
      count: c._count.invoices,
      content: (
        <DocTab
          empty="No invoices yet."
          total={c._count.invoices}
          all={all("/admin/invoices")}
          add={{
            href: `/admin/invoices/new?customer=${c.id}`,
            label: "New invoice",
          }}
          rows={c.invoices.map((inv) => {
            const state = invoiceState(inv.status, inv.dueDate);
            const due = invoiceDue(inv);
            return {
              key: inv.id,
              href: `/admin/invoices/${inv.id}`,
              title: inv.number,
              note: `${formatDay(inv.invoiceDate)} · due ${formatDay(inv.dueDate)}${due > 0 && due < inv.total ? ` · ${formatPrice(due)} left` : ""}`,
              amount: formatPrice(inv.total),
              status: (
                <StatusBadge status={state} label={invoiceStatusName[state]} />
              ),
            };
          })}
        />
      ),
    },
    {
      key: "payments",
      label: "Payments",
      count: c._count.payments,
      content: (
        <DocTab
          empty="No payments yet."
          total={c._count.payments}
          all={all("/admin/payments")}
          add={{
            href: `/admin/payments/new?customer=${c.id}`,
            label: "Record payment",
          }}
          rows={c.payments.map((p) => ({
            key: p.id,
            href: `/admin/payments/${p.id}`,
            title: p.number,
            note: `${formatDay(p.date)} · ${p.mode}`,
            amount: formatPrice(p.amount),
          }))}
        />
      ),
    },
    {
      key: "repairs",
      label: "Repairs",
      count: c._count.repairJobs,
      content: (
        <DocTab
          empty="No equipment in for repair yet."
          total={c._count.repairJobs}
          all={all("/admin/repairs")}
          add={{
            href: `/admin/repairs/new?customer=${c.id}`,
            label: "Take in equipment",
          }}
          rows={c.repairJobs.map((r) => {
            const stage = repairStage(r);
            return {
              key: r.id,
              href: `/admin/repairs/${r.id}`,
              title: r.number,
              note: `${equipmentName(r)} · ${formatDay(r.receivedOn)}`,
              status: <Pill tone={stageTone[stage]}>{stageName[stage]}</Pill>,
            };
          })}
        />
      ),
    },
    {
      key: "warranties",
      label: "Warranties",
      count: c._count.warranties,
      content: (
        <DocTab
          empty="No warranty certificates yet."
          total={c._count.warranties}
          all={all("/admin/warranties")}
          add={{
            href: `/admin/warranties/new?customer=${c.id}`,
            label: "Repair warranty",
          }}
          rows={c.warranties.map((w) => {
            const state = warrantyState(
              { endDate: dayOf(w.endDate), voided: Boolean(w.voidedAt) },
              dhakaToday(),
            );
            return {
              key: w.id,
              href: `/admin/warranties/${w.id}`,
              title: w.number,
              note: `${equipmentName(w)} · until ${formatDay(w.endDate)}`,
              status: <Pill tone={state.tone}>{state.label}</Pill>,
            };
          })}
        />
      ),
    },
  ];
}

async function CustomerView({ params, searchParams }: Props) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const [c, activities, sp, terms] = await Promise.all([
    getCustomer(id),
    getActivities("CUSTOMER", id),
    searchParams,
    getPaymentTerms(),
  ]);
  if (!c) notFound();
  const now = new Date();
  const follow = c.followUpAt ? followUpStatus(c.followUpAt, now) : null;
  const state = customerState(c);
  const tabs = documentTabs(c);
  // Opens on the furthest step they've come to that says most
  const start =
    ["invoices", "orders", "quotations", "leads"].find(
      (k) => tabs.find((t) => t.key === k)?.count,
    ) ?? "quotations";
  const openPos = c.purchaseOrders.filter((po) => !poFinished(po));
  const donePos = c.purchaseOrders.filter(poFinished);

  return (
    <div className="mx-auto max-w-[88rem]">
      {sp.existing ? (
        <p className={successNotice}>
          This number is already on file, so here is that customer.
        </p>
      ) : null}
      <RecordHero
        back={{ href: "/admin/customers", label: "Customers" }}
        title={c.company || c.name}
        badge={<Pill tone={state.tone}>{state.label}</Pill>}
        description={[
          c.company && [c.name, c.designation].filter(Boolean).join(", "),
          formatPhone(c.phone),
          c.city,
        ]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <>
            <a href={`tel:${c.phone}`} className={heroButton}>
              <Phone className="size-4" aria-hidden="true" />
              Call
            </a>
            <a
              href={whatsappTo(c.phone, customerMessage(c, c.staff.name))}
              target="_blank"
              rel="noopener noreferrer"
              className={heroButton}
            >
              <MessageCircle className="size-4" aria-hidden="true" />
              WhatsApp
            </a>
            {c.email ? (
              <a href={`mailto:${c.email}`} className={heroButton}>
                <Mail className="size-4" aria-hidden="true" />
                Email
              </a>
            ) : null}
            {c.due > 0 ? (
              <Link
                href={`/admin/payments/new?customer=${c.id}`}
                className={heroButton}
              >
                <Banknote className="size-4" aria-hidden="true" />
                Record payment
              </Link>
            ) : null}
            {c.advance > 0 ? (
              <Link
                href={`/admin/refunds/new?customer=${c.id}`}
                className={heroButton}
              >
                <Undo2 className="size-4" aria-hidden="true" />
                Refund
              </Link>
            ) : null}
            <ActionMenu
              label="New"
              className={heroPrimary}
              items={[
                { href: `/admin/leads/new?customer=${c.id}`, label: "Lead" },
                {
                  href: `/admin/quotations/new?customer=${c.id}`,
                  label: "Quotation",
                },
                {
                  href: `/admin/invoices/new?customer=${c.id}`,
                  label: "Invoice",
                },
                {
                  href: `/admin/payments/new?customer=${c.id}`,
                  label: "Payment received",
                },
              ]}
            />
          </>
        }
        facts={[
          { label: "To pay", value: formatPrice(c.due) },
          { label: "Advance with you", value: formatPrice(c.advance) },
          {
            label: "Bought",
            value: c.delivered.count
              ? `${formatPrice(c.delivered.total)} in ${plural(c.delivered.count, "order")}`
              : "Nothing delivered yet",
          },
          {
            label: "Follow-up",
            value: (
              <a href="#follow-up" className="hover:underline">
                {follow?.label ?? "None planned"}
              </a>
            ),
          },
        ]}
      />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 space-y-5">
          {c.purchaseOrders.length ? (
            <Panel
              title="Purchase orders"
              description="Received from this customer, and how far each one has come."
            >
              {openPos.length ? <PoList rows={openPos} /> : null}
              {donePos.length ? (
                <details
                  className={
                    openPos.length
                      ? "mt-4 border-t border-border/60 pt-4"
                      : undefined
                  }
                >
                  <summary className="cursor-pointer text-sm font-medium text-muted-foreground hover:text-foreground">
                    {donePos.length} delivered and paid
                  </summary>
                  <div className="mt-4">
                    <PoList rows={donePos} />
                  </div>
                </details>
              ) : null}
            </Panel>
          ) : null}

          <RecordTabs label="Documents" start={start} tabs={tabs} />

          <Panel title="Notes and history">
            <NoteForm subject="CUSTOMER" id={c.id} />
            <div className="mt-6 border-t border-border/60 pt-6">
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

        <div className="min-w-0 space-y-5">
          <Panel
            id="follow-up"
            title="Follow-up"
            description="Comes up on the To do page on the day."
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
            title="Details"
            actions={
              <EditCustomerButton
                terms={terms}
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
            }
          >
            <Facts
              items={[
                {
                  label: "Type",
                  value: c.type === "BUSINESS" ? "Business" : "Individual",
                },
                { label: "Contact", value: c.company ? c.name : null },
                { label: "Mobile", value: formatPhone(c.phone) },
                { label: "Email", value: c.email },
                { label: "Work phone", value: c.workPhone },
                { label: "Website", value: c.website },
                { label: "Company ID", value: c.taxId },
                {
                  label: "Payment terms",
                  value: paymentTermName(c.paymentTermDays, terms),
                },
                {
                  label: "Billing address",
                  value: c.address ? (
                    <span className="whitespace-pre-line">{c.address}</span>
                  ) : null,
                },
                {
                  label: "Delivery address",
                  value: c.shippingAddress ? (
                    <span className="whitespace-pre-line">
                      {c.shippingAddress}
                    </span>
                  ) : null,
                },
                {
                  label: "Customer since",
                  value: formatDhakaDay(c.createdAt),
                },
                {
                  label: "Last in touch",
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
            {c.remarks ? (
              <p className="mt-5 border-l-2 border-amber-400 pl-3 text-sm whitespace-pre-wrap">
                {c.remarks}
              </p>
            ) : null}
          </Panel>

          <Panel
            title="Contact persons"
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
