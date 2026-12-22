// src/app/(dashboard)/admin/payments/page.tsx
// Every payment received, newest first, Zoho style: date, receipt number, reference,
// customer, invoices paid, mode, amount and what's left as advance.

import { Banknote, HandCoins } from "lucide-react";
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
  TableFrame,
} from "@/components/admin/ui";
import { listPayments } from "@/lib/admin/payments";
import { formatPrice } from "@/lib/catalog/format";
import { formatDay } from "@/lib/quotations/dates";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Payments received" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default function PaymentsPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <PaymentsView {...props} />
    </Suspense>
  );
}

async function PaymentsView({ searchParams }: Props) {
  const sp = await searchParams;
  const q = one(sp.q)?.trim() || undefined;
  const data = await listPayments({
    q,
    page: one(sp.page),
    mode: one(sp.mode),
  });
  const modeHref = (mode?: string) => {
    const p = new URLSearchParams();
    if (mode) p.set("mode", mode);
    if (q) p.set("q", q);
    const s = p.toString();
    return `/admin/payments${s ? `?${s}` : ""}`;
  };

  return (
    <div className="mx-auto max-w-6xl">
      {sp.deleted ? <p className={successNotice}>Payment deleted.</p> : null}
      <PageHeader
        section="/admin/payments"
        title="Payments received"
        description="Money in from customers, each with its money receipt and the invoices it paid."
        actions={
          <Link href="/admin/payments/new" className={primary}>
            <Banknote className="size-4" aria-hidden="true" />
            Record payment
          </Link>
        }
      />

      <section
        aria-label="Summary"
        className={cn(
          card,
          "mb-6 grid divide-y sm:grid-cols-2 sm:divide-x sm:divide-y-0",
        )}
      >
        <div className="px-5 py-4">
          <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
            Received this month
          </p>
          <p className="mt-1 font-heading text-xl font-semibold tabular-nums">
            {formatPrice(data.summary.thisMonth)}
          </p>
          <p className="text-xs text-muted-foreground">
            {data.summary.thisMonthCount}{" "}
            {data.summary.thisMonthCount === 1 ? "payment" : "payments"}
          </p>
        </div>
        <div className="px-5 py-4">
          <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
            Advances not yet applied
          </p>
          <p className="mt-1 font-heading text-xl font-semibold tabular-nums">
            {formatPrice(data.summary.unused)}
          </p>
          <p className="text-xs text-muted-foreground">
            Unused credit across all customers
          </p>
        </div>
      </section>

      <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <nav
          aria-label="Filter by mode"
          className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0"
        >
          <ul className="flex w-max gap-1 rounded-xl border bg-background p-1 shadow-xs">
            {[undefined, ...data.modes.map((m) => m.mode)].map((m) => {
              const active = m === data.mode;
              const count = m
                ? (data.modes.find((x) => x.mode === m)?.count ?? 0)
                : data.modes.reduce((n, x) => n + x.count, 0);
              return (
                <li key={m ?? "all"}>
                  <Link
                    href={modeHref(m)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap",
                      active
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    {m ?? "All"}
                    <span className="text-xs tabular-nums opacity-80">
                      {count}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <SearchBox
          action="/admin/payments"
          q={q}
          placeholder="Receipt, reference, customer or invoice"
        />
      </div>

      {data.rows.length ? (
        <TableFrame>
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Receipt#</th>
              <th scope="col">Reference</th>
              <th scope="col">Customer</th>
              <th scope="col">Invoice#</th>
              <th scope="col">Mode</th>
              <th scope="col" className="text-right">
                Amount
              </th>
              <th scope="col" className="text-right">
                Unused
              </th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((r) => (
              <tr key={r.id} className="relative">
                <td className="whitespace-nowrap text-muted-foreground">
                  {formatDay(r.date)}
                </td>
                <td>
                  <Link
                    href={`/admin/payments/${r.id}`}
                    className="font-mono text-[13px] font-semibold text-primary after:absolute after:inset-0 hover:underline"
                  >
                    {r.number}
                  </Link>
                </td>
                <td className="text-muted-foreground">{r.reference ?? "—"}</td>
                <td className="font-medium">
                  {r.customer.company || r.customer.name}
                </td>
                <td className="font-mono text-[13px] text-muted-foreground">
                  {r.allocations.map((a) => a.invoice.number).join(", ") || "—"}
                </td>
                <td>{r.mode}</td>
                <td className="text-right font-medium whitespace-nowrap tabular-nums">
                  {formatPrice(r.amount)}
                </td>
                <td
                  className={cn(
                    "text-right whitespace-nowrap tabular-nums",
                    r.unused > 0
                      ? "font-medium text-amber-700"
                      : "text-muted-foreground",
                  )}
                >
                  {formatPrice(r.unused)}
                </td>
              </tr>
            ))}
          </tbody>
        </TableFrame>
      ) : (
        <EmptyState
          icon={HandCoins}
          title={q || data.mode ? "No payments match" : "No payments yet"}
          text={
            q || data.mode
              ? "Try another search or mode."
              : "Record one from an invoice's page, a customer's page, or here."
          }
          action={
            q || data.mode ? undefined : (
              <Link href="/admin/payments/new" className={primary}>
                <Banknote className="size-4" aria-hidden="true" />
                Record payment
              </Link>
            )
          }
        />
      )}

      <Pagination
        base="/admin/payments"
        page={data.page}
        pages={data.pages}
        total={data.total}
        query={{ q, mode: data.mode }}
      />
    </div>
  );
}
