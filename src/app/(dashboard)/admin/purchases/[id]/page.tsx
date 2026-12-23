// src/app/(dashboard)/admin/purchases/[id]/page.tsx
// One purchase from order to payment: its items with their real cost, the supplier's bill,
// what's been paid, the import costs, and its history.

import {
  AlarmClock,
  Banknote,
  Calculator,
  FileMinus2,
  FileText,
  History,
  Package,
  PencilLine,
  Plus,
  ReceiptText,
  ScanLine,
  Ship,
  Warehouse,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CreditList } from "@/components/admin/credit-list";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import {
  BillButton,
  DeletePurchase,
  PurchaseStatusTools,
} from "@/components/admin/purchase-actions";
import { NoteForm } from "@/components/admin/record-forms";
import { PurchaseSerialsForm } from "@/components/admin/stock-forms";
import { btn, primary, successNotice } from "@/components/admin/styles";
import { Timeline } from "@/components/admin/timeline";
import { ReminderBox } from "@/components/admin/todo-forms";
import {
  DetailList,
  PageHeader,
  Panel,
  PdfButtons,
  Pill,
  StatusBadge,
} from "@/components/admin/ui";
import { purchaseStatusName } from "@/lib/admin/labels";
import { getPurchase } from "@/lib/admin/purchases";
import { getActivities } from "@/lib/admin/queries";
import { purchaseSerials } from "@/lib/admin/stock";
import { reminderFor } from "@/lib/admin/todo";
import { requireStaff } from "@/lib/auth/session";
import { formatPrice } from "@/lib/catalog/format";
import { formatMoney, TAKA } from "@/lib/purchases/money";
import { dayOf, dhakaToday, formatDay } from "@/lib/quotations/dates";
import { formatPercent } from "@/lib/quotations/totals";
import { cn } from "@/lib/utils";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const metadata: Metadata = { title: "Purchase" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function PurchasePage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <PurchaseView {...props} />
    </Suspense>
  );
}

async function PurchaseView({ params, searchParams }: Props) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const [p, serialRows, activities, staff, reminder, sp] = await Promise.all([
    getPurchase(id),
    purchaseSerials(id),
    getActivities("PURCHASE", id),
    requireStaff(),
    reminderFor("BILL", id),
    searchParams,
  ]);
  if (!p) notFound();
  const money = (n: number) => formatMoney(n, p.currency);
  const cancelled = p.status === "CANCELLED";
  const overdue =
    p.payable && p.balance > 0 && p.dueDate && dayOf(p.dueDate) < dhakaToday();
  const canPay =
    (p.status === "ORDERED" || p.status === "RECEIVED") && p.balance > 0;
  const line = (label: string, value: string, strong?: boolean) => (
    <div
      className={cn(
        "flex justify-between gap-4",
        strong && "border-t pt-1.5 font-semibold",
      )}
    >
      <dt className={strong ? "" : "text-muted-foreground"}>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );

  return (
    <div className="mx-auto max-w-6xl">
      {sp.saved ? (
        <p className={successNotice}>Purchase saved.</p>
      ) : sp.cost ? (
        <p className={successNotice}>
          Import cost saved and shared over the items.
        </p>
      ) : null}
      <PageHeader
        back={{ href: "/admin/purchases", label: "Purchases" }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span className="font-mono">{p.number}</span>
            <StatusBadge
              status={p.status}
              label={purchaseStatusName[p.status]}
            />
            {cancelled || !p.total ? null : p.balance <= 0 ? (
              <Pill tone={p.credited >= p.total ? "gray" : "green"}>
                {p.credited >= p.total ? "Credited" : "Paid"}
              </Pill>
            ) : overdue ? (
              <Pill tone="red">Overdue</Pill>
            ) : p.amountPaid > 0 ? (
              <Pill tone="amber">Part paid</Pill>
            ) : null}
          </span>
        }
        description={`${p.supplier.name} · ${money(p.total)} · ${formatDay(p.orderDate)}`}
        actions={
          <>
            {cancelled || p.credited ? null : (
              <Link href={`/admin/purchases/${p.id}/edit`} className={btn}>
                <PencilLine className="size-4" aria-hidden="true" />
                Edit
              </Link>
            )}
            <PdfButtons href={`/admin/purchases/${p.id}/pdf`} />
            {canPay ? (
              <Link
                href={`/admin/supplier-payments/new?purchase=${p.id}`}
                className={primary}
              >
                <Banknote className="size-4" aria-hidden="true" />
                Pay supplier
              </Link>
            ) : null}
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-6">
          <Panel title="Next step">
            <PurchaseStatusTools
              id={p.id}
              number={p.number}
              status={p.status}
            />
            {p.status === "DRAFT" ? (
              <p className="mt-3 text-xs text-muted-foreground">
                Send the PDF to the supplier, then mark it ordered. Payments can
                be recorded from then on.
              </p>
            ) : null}
          </Panel>

          {p.status === "RECEIVED" && serialRows.length ? (
            <Panel
              id="serials"
              title="Serial numbers"
              icon={ScanLine}
              description="These goods are in stock now. Enter what's on each unit."
            >
              <PurchaseSerialsForm
                key={serialRows
                  .map((r) => [r.quantity, r.followed, ...r.here, ...r.gone])
                  .join("|")}
                purchaseId={p.id}
                rows={serialRows}
              />
            </Panel>
          ) : null}

          <Panel title="Items" icon={Package} bodyClassName="p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[36rem] text-sm">
                <thead className="border-b bg-muted/40 text-left text-xs tracking-wide text-muted-foreground uppercase">
                  <tr>
                    <th scope="col" className="px-5 py-2.5 font-medium">
                      Item
                    </th>
                    <th
                      scope="col"
                      className="px-3 py-2.5 text-right font-medium"
                    >
                      Qty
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
                      Amount
                    </th>
                    <th
                      scope="col"
                      className="px-5 py-2.5 text-right font-medium"
                      title="In taka, with import costs, for one unit"
                    >
                      Real cost each
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {p.items.map((i) => (
                    <tr key={i.id} className="align-top">
                      <td className="px-5 py-3">
                        {i.product ? (
                          <Link
                            href={`/product/${i.product.slug}`}
                            target="_blank"
                            className="font-medium hover:text-primary hover:underline"
                          >
                            {i.name}
                          </Link>
                        ) : (
                          <span className="font-medium">{i.name}</span>
                        )}
                        {i.model || i.brand ? (
                          <span className="block text-xs text-muted-foreground">
                            {[i.model, i.brand].filter(Boolean).join(" · ")}
                          </span>
                        ) : null}
                        {i.details ? (
                          <span className="block text-xs whitespace-pre-line text-muted-foreground">
                            {i.details}
                          </span>
                        ) : null}
                        {i.product ? (
                          <Link
                            href={`/admin/stock/${i.product.id}`}
                            className="mt-1 mr-1.5 inline-block rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:underline"
                          >
                            See stock
                          </Link>
                        ) : null}
                        {i.order ? (
                          <Link
                            href={`/admin/orders/${i.order.id}`}
                            className="mt-1 inline-block rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-800 hover:underline"
                          >
                            For {i.order.number} ·{" "}
                            {i.order.company || i.order.name}
                          </Link>
                        ) : (
                          <span className="mt-1 inline-block rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                            For stock
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap tabular-nums">
                        {i.quantity.toLocaleString("en-US")} {i.unit}
                        {i.sentBack ? (
                          <span className="block text-xs text-muted-foreground">
                            {i.sentBack} sent back
                          </span>
                        ) : null}
                      </td>
                      <td className="px-3 py-3 text-right whitespace-nowrap tabular-nums">
                        {money(i.unitPrice)}
                      </td>
                      <td className="px-3 py-3 text-right font-medium whitespace-nowrap tabular-nums">
                        {money(i.lineTotal)}
                      </td>
                      <td className="px-5 py-3 text-right font-medium whitespace-nowrap tabular-nums">
                        {i.unitCost ? formatPrice(i.unitCost) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <dl className="ml-auto max-w-sm space-y-1.5 border-t p-5 text-sm">
              {line("Subtotal", money(p.subtotal))}
              {p.discount ? line("Discount", money(-p.discount)) : null}
              {p.freight ? line("Freight", money(p.freight)) : null}
              {p.vatAmount
                ? line(
                    `VAT ${formatPercent(p.vatPercent)}%`,
                    money(p.vatAmount),
                  )
                : null}
              {p.adjustment ? line("Adjustment", money(p.adjustment)) : null}
              {line("Total", money(p.total), true)}
              {p.credited ? line("Credit notes", money(-p.credited)) : null}
              {p.amountPaid ? line("Paid", money(p.amountPaid)) : null}
              {(p.amountPaid || p.credited) && p.balance > 0
                ? line("Left to pay", money(p.balance))
                : null}
            </dl>
          </Panel>

          <Panel
            id="costs"
            title="Import and other costs"
            icon={Ship}
            description="Freight, customs duty, C&F and transport paid to others for these goods."
            actions={
              cancelled ? null : (
                <Link
                  href={`/admin/expenses/new?purchase=${p.id}`}
                  className={btn}
                >
                  <Plus className="size-4" aria-hidden="true" />
                  Add cost
                </Link>
              )
            }
          >
            {p.costs.length ? (
              <ul className="-my-2 divide-y">
                {p.costs.map((c) => (
                  <li
                    key={c.id}
                    className="relative flex items-center justify-between gap-4 py-2.5 text-sm"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/admin/expenses/${c.id}`}
                        className="font-medium after:absolute after:inset-0 hover:text-primary hover:underline"
                      >
                        {c.category}
                      </Link>
                      <p className="truncate text-xs text-muted-foreground">
                        {[formatDay(c.date), c.payee, c.number]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                    <span className="shrink-0 font-medium tabular-nums">
                      {formatPrice(c.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">None recorded.</p>
            )}
          </Panel>

          {p.status === "RECEIVED" ? (
            <Panel
              title="Goods sent back or price wrong"
              icon={FileMinus2}
              actions={
                p.credited < p.total ? (
                  <Link
                    href={`/admin/credit-notes/new?purchase=${p.id}`}
                    className={btn}
                  >
                    <Plus className="size-4" aria-hidden="true" />
                    Add their credit note
                  </Link>
                ) : undefined
              }
            >
              {p.creditNotes.length ? (
                <CreditList
                  rows={p.creditNotes.map((c) => ({
                    ...c,
                    href: `/admin/credit-notes/${c.id}`,
                    note: c.reason,
                    amount: money(-c.total),
                  }))}
                />
              ) : (
                <p className="text-sm text-muted-foreground">
                  No credit from the supplier on this purchase.
                </p>
              )}
            </Panel>
          ) : null}

          <Panel title="Notes and history" icon={History}>
            <NoteForm subject="PURCHASE" id={p.id} />
            <div className="mt-6 border-t pt-6">
              <Timeline entries={activities} />
            </div>
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Supplier" icon={Warehouse}>
            <DetailList
              items={[
                {
                  label: "Name",
                  value: (
                    <Link
                      href={`/admin/suppliers/${p.supplier.id}`}
                      className="hover:text-primary hover:underline"
                    >
                      {p.supplier.name}
                    </Link>
                  ),
                },
                { label: "Attention", value: p.attention },
                { label: "Their quotation", value: p.reference },
                {
                  label: "Expected by",
                  value: p.expectedDate ? formatDay(p.expectedDate) : null,
                },
                {
                  label: "Received",
                  value: p.receivedDate ? formatDay(p.receivedDate) : null,
                },
                { label: "Shipping", value: p.shipping },
                { label: "Payment terms", value: p.paymentTerms },
                { label: "Created by", value: p.createdBy?.name },
              ]}
            />
          </Panel>

          <Panel title="Their bill" icon={ReceiptText}>
            {p.billNumber && p.billDate && p.dueDate ? (
              <DetailList
                items={[
                  {
                    label: "Bill number",
                    value: (
                      <span className="font-mono text-[13px]">
                        {p.billNumber}
                      </span>
                    ),
                  },
                  { label: "Bill date", value: formatDay(p.billDate) },
                  {
                    label: "Pay by",
                    value: (
                      <span className={overdue ? "text-destructive" : ""}>
                        {formatDay(p.dueDate)}
                      </span>
                    ),
                  },
                ]}
              />
            ) : (
              <p className="text-sm text-muted-foreground">
                Not here yet. Add it when their invoice arrives.
              </p>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              {p.billFileName ? (
                <a
                  href={`/admin/purchases/${p.id}/bill`}
                  target="_blank"
                  rel="noopener"
                  title={p.billFileName}
                  className={btn}
                >
                  <FileText className="size-4" aria-hidden="true" />
                  Open the bill
                </a>
              ) : null}
              {cancelled ? null : (
                <BillButton
                  id={p.id}
                  termDays={p.supplier.paymentTermDays}
                  bill={
                    p.billNumber && p.billDate && p.dueDate
                      ? {
                          number: p.billNumber,
                          date: dayOf(p.billDate),
                          due: dayOf(p.dueDate),
                          fileName: p.billFileName,
                        }
                      : null
                  }
                />
              )}
            </div>
          </Panel>

          {p.payable && p.balance > 0 ? (
            <Panel title="Reminder" icon={AlarmClock}>
              <ReminderBox
                kind="BILL"
                id={p.id}
                reminder={reminder}
                today={dhakaToday()}
              />
            </Panel>
          ) : null}

          <Panel title="Payments" icon={Banknote}>
            {p.allocations.length ? (
              <ul className="-my-2 divide-y">
                {p.allocations.map((a) => (
                  <li
                    key={a.payment.id}
                    className="relative flex items-center justify-between gap-4 py-2.5 text-sm"
                  >
                    <div className="min-w-0">
                      <Link
                        href={`/admin/supplier-payments/${a.payment.id}`}
                        className="font-mono text-[13px] font-semibold text-primary after:absolute after:inset-0 hover:underline"
                      >
                        {a.payment.number}
                      </Link>
                      <p className="truncate text-xs text-muted-foreground">
                        {formatDay(a.payment.date)} · {a.payment.mode}
                      </p>
                    </div>
                    <span className="shrink-0 text-right font-medium tabular-nums">
                      {money(a.amount)}
                      {p.currency === TAKA ? null : (
                        <span className="block text-xs font-normal text-muted-foreground">
                          {formatPrice(a.amountTaka)}
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Nothing paid yet.</p>
            )}
          </Panel>

          <Panel title="Real cost" icon={Calculator}>
            <dl className="space-y-1.5 text-sm">
              {line("Goods", formatPrice(p.landed.goods))}
              {line("Import and other costs", formatPrice(p.landed.extra))}
              {line("Total in taka", formatPrice(p.landed.total), true)}
            </dl>
            <p className="mt-3 text-xs text-muted-foreground">
              {p.currency === TAKA
                ? "Shared over the items by their value."
                : `Paid amounts count at what left your account; the rest at ${p.exchangeRate} taka per ${p.currency}. Shared over the items by their value.`}
            </p>
          </Panel>

          {staff.role === "ADMIN" &&
          !p.allocations.length &&
          !p.costs.length ? (
            <Panel title="Delete">
              <DeletePurchase id={p.id} number={p.number} />
              <p className="mt-3 text-xs text-muted-foreground">
                Only admins, and only while no payments or costs are on it.
              </p>
            </Panel>
          ) : null}
        </div>
      </div>
    </div>
  );
}
