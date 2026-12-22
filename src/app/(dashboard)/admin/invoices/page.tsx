// src/app/(dashboard)/admin/invoices/page.tsx
// Every invoice, newest first, Zoho style: what customers owe at the top, then the list
// with status (overdue by N days), due date, amount and balance due.

import { FilePlus2, ReceiptText } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { card, primary, successNotice } from "@/components/admin/styles";
import {
  EmptyState,
  PageHeader,
  Pagination,
  SearchBox,
  StatusBadge,
  StatusTabs,
  TableFrame,
} from "@/components/admin/ui";
import { listInvoices } from "@/lib/admin/invoices";
import {
  type InvoiceState,
  invoiceState,
  invoiceStatusName,
} from "@/lib/admin/labels";
import { formatPrice } from "@/lib/catalog/format";
import { daysBetween } from "@/lib/invoices/terms";
import { dayOf, dhakaToday, formatDay } from "@/lib/quotations/dates";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Invoices" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

const tabs: InvoiceState[] = [
  "DRAFT",
  "SENT",
  "OVERDUE",
  "PARTIALLY_PAID",
  "PAID",
  "VOID",
];

export default function InvoicesPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <InvoicesView {...props} />
    </Suspense>
  );
}

async function InvoicesView({ searchParams }: Props) {
  const sp = await searchParams;
  const q = one(sp.q)?.trim() || undefined;
  const data = await listInvoices({
    status: one(sp.status),
    q,
    page: one(sp.page),
  });
  const today = dhakaToday();
  const { OVERDUE: _o, ...real } = data.counts;
  const allCount = Object.values(real).reduce((a, b) => a + (b ?? 0), 0);
  const summary: [string, number, string?][] = [
    ["Total outstanding", data.summary.open],
    ["Due today", data.summary.dueToday],
    ["Due within 30 days", data.summary.due30],
    ["Overdue", data.summary.overdue, "text-red-700"],
  ];

  return (
    <div className="mx-auto max-w-6xl">
      {sp.deleted ? <p className={successNotice}>Invoice deleted.</p> : null}
      <PageHeader
        section="/admin/invoices"
        title="Invoices"
        description="Bills to customers, with what's been paid and what's still owed."
        actions={
          <Link href="/admin/invoices/new" className={primary}>
            <FilePlus2 className="size-4" aria-hidden="true" />
            New invoice
          </Link>
        }
      />

      <section
        aria-label="Receivables"
        className={cn(
          card,
          "mb-6 grid divide-y sm:grid-cols-4 sm:divide-x sm:divide-y-0",
        )}
      >
        {summary.map(([label, amount, tone]) => (
          <div key={label} className="px-5 py-4">
            <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
              {label}
            </p>
            <p
              className={cn(
                "mt-1 font-heading text-xl font-semibold tabular-nums",
                amount > 0 && tone,
              )}
            >
              {formatPrice(amount)}
            </p>
          </div>
        ))}
      </section>

      <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <StatusTabs
          base="/admin/invoices"
          statuses={tabs}
          names={invoiceStatusName}
          counts={data.counts}
          current={data.status}
          q={q}
          allCount={allCount}
        />
        <SearchBox
          action="/admin/invoices"
          q={q}
          status={data.status}
          placeholder="Number, order number, customer or product"
        />
      </div>

      {data.rows.length ? (
        <TableFrame>
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Invoice#</th>
              <th scope="col">Order number</th>
              <th scope="col">Customer</th>
              <th scope="col">Status</th>
              <th scope="col">Due date</th>
              <th scope="col" className="text-right">
                Amount
              </th>
              <th scope="col" className="text-right">
                Balance due
              </th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((r) => {
              const state = invoiceState(r.status, r.dueDate);
              const late = daysBetween(dayOf(r.dueDate), today);
              const balance =
                r.status === "VOID" ? 0 : Math.max(0, r.total - r.amountPaid);
              return (
                <tr key={r.id} className="relative">
                  <td className="whitespace-nowrap text-muted-foreground">
                    {formatDay(r.invoiceDate)}
                  </td>
                  <td>
                    <Link
                      href={`/admin/invoices/${r.id}`}
                      className="font-mono text-[13px] font-semibold text-primary after:absolute after:inset-0 hover:underline"
                    >
                      {r.number}
                    </Link>
                  </td>
                  <td className="font-mono text-[13px] text-muted-foreground">
                    {r.orderNumber ?? "—"}
                  </td>
                  <td>
                    <span className="block font-medium">
                      {r.company || r.name}
                    </span>
                    {r.company ? (
                      <span className="block text-xs text-muted-foreground">
                        {r.name}
                      </span>
                    ) : null}
                  </td>
                  <td>
                    <StatusBadge
                      status={state}
                      label={
                        state === "OVERDUE"
                          ? `Overdue by ${late} ${late === 1 ? "day" : "days"}`
                          : invoiceStatusName[state]
                      }
                    />
                  </td>
                  <td className="whitespace-nowrap text-muted-foreground">
                    {formatDay(r.dueDate)}
                  </td>
                  <td className="text-right font-medium whitespace-nowrap tabular-nums">
                    {formatPrice(r.total)}
                  </td>
                  <td
                    className={cn(
                      "text-right whitespace-nowrap tabular-nums",
                      balance > 0 ? "font-medium" : "text-muted-foreground",
                    )}
                  >
                    {formatPrice(balance)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </TableFrame>
      ) : (
        <EmptyState
          icon={ReceiptText}
          title={q || data.status ? "No invoices match" : "No invoices yet"}
          text={
            q || data.status
              ? "Try another search or status."
              : "Make one from an accepted quotation, an order, a customer's page, or here."
          }
          action={
            q || data.status ? undefined : (
              <Link href="/admin/invoices/new" className={primary}>
                <FilePlus2 className="size-4" aria-hidden="true" />
                New invoice
              </Link>
            )
          }
        />
      )}

      <Pagination
        base="/admin/invoices"
        page={data.page}
        pages={data.pages}
        total={data.total}
        query={{ status: data.status, q }}
      />
    </div>
  );
}
