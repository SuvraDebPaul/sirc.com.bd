// src/app/(dashboard)/admin/expenses/page.tsx
// Expenses: what this month cost, then every expense, newest first, by purpose and category.
import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  ExpenseCategories,
  ExpenseFigures,
  ExpenseLines,
} from "@/components/admin/expense-list";
import { FilterMenu } from "@/components/admin/filter-menu";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { primary, successNotice } from "@/components/admin/styles";
import {
  EmptyState,
  hrefWith,
  ListCard,
  ListToolbar,
  Pagination,
  SearchBox,
  StatusTabs,
} from "@/components/admin/ui";
import { getExpenseFigures, listExpenses } from "@/lib/admin/expenses";
import { expenseKindName, expenseKinds } from "@/lib/admin/labels";
import { dhakaToday } from "@/lib/quotations/dates";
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

export default function ExpensesPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton cards />}>
      <ExpensesView {...props} />
    </Suspense>
  );
}

async function ExpensesView({ searchParams }: Props) {
  const sp = await searchParams;
  const q = one(sp.q)?.trim() || undefined;
  const [figures, data] = await Promise.all([
    getExpenseFigures(),
    listExpenses({
      q,
      page: one(sp.page),
      kind: one(sp.kind),
      receipt: one(sp.receipt),
      category: one(sp.category),
      month: one(sp.month),
    }),
  ]);
  const base = "/admin/expenses";
  const { month, kind, category } = data;
  const receipt = data.noReceipt ? "none" : undefined;
  const query = { q, kind, month, category, receipt };
  const filtered = Object.values(query).some(Boolean);
  // The one it's showing is on the menu even when nothing was spent in it
  const months = [
    ...new Set([...(month ? [month] : []), figures.month, ...data.months]),
  ]
    .sort()
    .reverse();

  return (
    <div className="mx-auto max-w-[88rem]">
      {/* The top bar shows the page name */}
      <h1 className="sr-only">Expenses</h1>
      {sp.deleted ? (
        <p className={successNotice}>Expense deleted.</p>
      ) : sp.saved ? (
        <p className={successNotice}>Expense saved.</p>
      ) : null}
      <ExpenseFigures
        f={figures}
        month={category ? undefined : month}
        kind={kind}
        noReceipt={data.noReceipt}
      />

      <ListCard>
        <ListToolbar>
          <StatusTabs
            base={base}
            label="Filter by purpose"
            param="kind"
            statuses={expenseKinds}
            names={expenseKindName}
            counts={data.kinds}
            current={kind}
            q={q}
            keep={{ month, receipt }}
          />
          <div className="flex grow flex-wrap items-center justify-end gap-2">
            <SearchBox
              action={base}
              q={q}
              keep={{ kind, month, category, receipt }}
              placeholder="Payee, category, note or number"
            />
            <FilterMenu
              label="Any month"
              options={[undefined, ...months].map((m) => ({
                label: m ? monthName(m) : "Any month",
                href: hrefWith(base, { ...query, month: m }),
                current: m === month,
              }))}
            />
            {/* Turned on with the card above */}
            {receipt ? (
              <FilterMenu
                label="Receipt or not"
                options={[undefined, "none"].map((r) => ({
                  label: r ? "No receipt" : "Receipt or not",
                  href: hrefWith(base, { ...query, receipt: r }),
                  current: r === receipt,
                }))}
              />
            ) : null}
            <Link
              href="/admin/expenses/new"
              className={cn(primary, "shrink-0")}
            >
              <Plus className="size-4" aria-hidden="true" />
              Record expense
            </Link>
          </div>
        </ListToolbar>

        <ExpenseCategories data={data} query={query} />

        {data.rows.length ? (
          <ExpenseLines rows={data.rows} today={dhakaToday()} />
        ) : (
          <EmptyState
            title={filtered ? "No expenses match" : "No expenses yet"}
            text={
              filtered
                ? "Try another month, category or search."
                : "Record what the business spends, with a photo of the receipt."
            }
          />
        )}

        <Pagination
          base={base}
          page={data.page}
          pages={data.pages}
          total={data.total}
          query={query}
        />
      </ListCard>
    </div>
  );
}
