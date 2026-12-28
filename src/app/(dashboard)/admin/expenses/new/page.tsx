// src/app/(dashboard)/admin/expenses/new/page.tsx
// Record an expense: a running cost, an import cost (?purchase=) or one deal's (?order=).

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ExpenseForm } from "@/components/admin/expense-form";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { PageHeader } from "@/components/admin/ui";
import { expenseValues } from "@/lib/admin/expenses";

export const metadata: Metadata = { title: "Record expense" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default function NewExpensePage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
      <NewExpenseView {...props} />
    </Suspense>
  );
}

async function NewExpenseView({ searchParams }: Props) {
  const sp = await searchParams;
  const purchase = one(sp.purchase);
  const order = one(sp.order);
  const initial = await expenseValues({ purchase, order });
  if (!initial) notFound();
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={
          purchase
            ? { href: `/admin/purchases/${purchase}`, label: "Purchase" }
            : order
              ? { href: `/admin/orders/${order}`, label: "Sales order" }
              : { href: "/admin/expenses", label: "Expenses" }
        }
        title={purchase ? "Add an import cost" : "Record expense"}
        description={initial.link ? `For ${initial.link.label}` : undefined}
      />
      <ExpenseForm initial={initial} />
    </div>
  );
}
