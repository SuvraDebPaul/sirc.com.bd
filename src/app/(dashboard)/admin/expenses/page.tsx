// src/app/(dashboard)/admin/expenses/page.tsx
// Money spent on running the business, on imports and on deals, by month and category.

import { ChevronLeft, ChevronRight, Paperclip, Wallet } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { btn, card, primary, successNotice } from "@/components/admin/styles";
import {
  EmptyState,
  hrefWith,
  PageHeader,
  Pagination,
  SearchBox,
  TableFrame,
} from "@/components/admin/ui";
import { listExpenses } from "@/lib/admin/expenses";
import { formatPrice } from "@/lib/catalog/format";
import { dhakaToday, formatDay } from "@/lib/quotations/dates";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Expenses" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

const monthName = (month: string) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
/** "2026-01" and -1 → "2025-12" */
const shift = (month: string, by: number) => {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
};

export default function ExpensesPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <ExpensesView {...props} />
    </Suspense>
  );
}

async function ExpensesView({ searchParams }: Props) {
  const sp = await searchParams;
  const q = one(sp.q)?.trim() || undefined;
  const data = await listExpenses({
    q,
    page: one(sp.page),
    category: one(sp.category),
    month: one(sp.month),
  });
  const { month, category } = data;
  const base = "/admin/expenses";
  const thisMonth = dhakaToday().slice(0, 7);
  const filtered = Boolean(q || month || category);
  const add = (
    <Link href="/admin/expenses/new" className={primary}>
      <Wallet className="size-4" aria-hidden="true" />
      Record expense
    </Link>
  );
  return (
    <div className="mx-auto max-w-6xl">
      {sp.deleted ? (
        <p className={successNotice}>Expense deleted.</p>
      ) : sp.saved ? (
        <p className={successNotice}>Expense saved.</p>
      ) : null}
      <PageHeader
        section="/admin/expenses"
        title="Expenses"
        description="Rent, salary and bills, import costs, and what was spent on deals."
        actions={add}
      />

      <section
        aria-label="Summary"
        className={cn(
          card,
          "mb-6 grid divide-y md:grid-cols-[16rem_minmax(0,1fr)] md:divide-x md:divide-y-0",
        )}
      >
        <div className="px-5 py-4">
          <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
            {category ?? "Total spent"}
          </p>
          <p className="mt-1 font-heading text-xl font-semibold tabular-nums">
            {formatPrice(data.sum)}
          </p>
          <p className="text-xs text-muted-foreground">
            {month ? monthName(month) : "All time"}
            {q ? `, matching “${q}”` : ""}
          </p>
        </div>
        <div className="flex flex-wrap content-start gap-2 px-5 py-4">
          {data.categories.length ? (
            data.categories.map((c) => {
              const active = c.name === category;
              return (
                <Link
                  key={c.name}
                  href={hrefWith(base, {
                    q,
                    month,
                    category: active ? undefined : c.name,
                  })}
                  aria-current={active ? "true" : undefined}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium",
                    active
                      ? "border-primary bg-primary text-primary-foreground"
                      : "hover:bg-muted",
                  )}
                >
                  {c.name}
                  <span className="tabular-nums opacity-75">
                    {formatPrice(c.amount)}
                  </span>
                </Link>
              );
            })
          ) : (
            <p className="text-sm text-muted-foreground">
              Nothing spent{month ? ` in ${monthName(month)}` : " yet"}.
            </p>
          )}
        </div>
      </section>

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <nav aria-label="Month" className="flex flex-wrap items-center gap-2">
          <Link
            href={hrefWith(base, { q, category })}
            aria-current={month ? undefined : "page"}
            className={cn(btn, !month && "border-primary/50 text-primary")}
          >
            All time
          </Link>
          <Link
            href={hrefWith(base, {
              q,
              category,
              month: month ? shift(month, -1) : shift(thisMonth, -1),
            })}
            aria-label="Previous month"
            className={cn(btn, "px-2")}
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
          </Link>
          <Link
            href={hrefWith(base, { q, category, month: month ?? thisMonth })}
            aria-current={month ? "page" : undefined}
            className={cn(btn, month && "border-primary/50 text-primary")}
          >
            {monthName(month ?? thisMonth)}
          </Link>
          {month && month < thisMonth ? (
            <Link
              href={hrefWith(base, { q, category, month: shift(month, 1) })}
              aria-label="Next month"
              className={cn(btn, "px-2")}
            >
              <ChevronRight className="size-4" aria-hidden="true" />
            </Link>
          ) : null}
        </nav>
        <SearchBox
          action={base}
          q={q}
          keep={{ month, category }}
          placeholder="Payee, category, note or number"
        />
      </div>

      {data.rows.length ? (
        <TableFrame>
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Expense</th>
              <th scope="col">For</th>
              <th scope="col">Paid from</th>
              <th scope="col" className="text-right">
                Amount
              </th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((e) => (
              <tr key={e.id} className="relative">
                <td className="whitespace-nowrap text-muted-foreground">
                  {formatDay(e.date)}
                </td>
                <td>
                  <Link
                    href={`/admin/expenses/${e.id}`}
                    className="font-medium after:absolute after:inset-0 hover:text-primary hover:underline"
                  >
                    {e.category}
                  </Link>
                  {e.hasFile ? (
                    <Paperclip
                      className="ml-1.5 inline size-3.5 text-muted-foreground"
                      aria-label="Has a receipt"
                    />
                  ) : null}
                  <span className="block max-w-xs truncate text-xs text-muted-foreground">
                    {[e.number, e.payee, e.notes].filter(Boolean).join(" · ")}
                  </span>
                </td>
                <td>
                  {e.purchase || e.order ? (
                    <Link
                      href={
                        e.purchase
                          ? `/admin/purchases/${e.purchase.id}`
                          : `/admin/orders/${e.order?.id}`
                      }
                      className="relative z-10 font-mono text-[13px] text-primary hover:underline"
                    >
                      {e.purchase?.number ?? e.order?.number}
                    </Link>
                  ) : (
                    <span className="text-muted-foreground">Business</span>
                  )}
                </td>
                <td>
                  {e.account?.name ?? "—"}
                  <span className="block text-xs text-muted-foreground">
                    {e.mode}
                  </span>
                </td>
                <td className="text-right font-medium whitespace-nowrap tabular-nums">
                  {formatPrice(e.amount)}
                </td>
              </tr>
            ))}
          </tbody>
        </TableFrame>
      ) : (
        <EmptyState
          icon={Wallet}
          title={filtered ? "No expenses match" : "No expenses yet"}
          text={
            filtered
              ? "Try another month, category or search."
              : "Record what the business spends, with a photo of the receipt."
          }
          action={filtered ? undefined : add}
        />
      )}
      <Pagination
        base={base}
        page={data.page}
        pages={data.pages}
        total={data.total}
        query={{ q, month, category }}
      />
    </div>
  );
}
