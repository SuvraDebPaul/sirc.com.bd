// src/app/(dashboard)/admin/expenses/[id]/page.tsx
// One expense: change it, open its receipt, and see who recorded it.

import { FileText } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DeleteExpense, ExpenseForm } from "@/components/admin/expense-form";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { btn } from "@/components/admin/styles";
import { Timeline } from "@/components/admin/timeline";
import { PageHeader, Panel } from "@/components/admin/ui";
import { expenseValues } from "@/lib/admin/expenses";
import { getActivities } from "@/lib/admin/queries";
import { requireStaff } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Expense" };

type Props = { params: Promise<{ id: string }> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function ExpensePage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
      <ExpenseView {...props} />
    </Suspense>
  );
}

async function ExpenseView({ params }: Props) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const [initial, activities, staff] = await Promise.all([
    expenseValues({ id }),
    getActivities("EXPENSE", id),
    requireStaff(),
  ]);
  if (!initial) notFound();
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={{ href: "/admin/expenses", label: "Expenses" }}
        title={initial.category}
        description={[
          initial.number,
          initial.payee && `to ${initial.payee}`,
          initial.link && `for ${initial.link.label}`,
        ]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <>
            {initial.fileName ? (
              <a
                href={`/admin/expenses/${id}/receipt`}
                target="_blank"
                rel="noopener"
                title={initial.fileName}
                className={btn}
              >
                <FileText className="size-4" aria-hidden="true" />
                Open receipt
              </a>
            ) : null}
            {staff.role === "ADMIN" ? (
              <DeleteExpense id={id} number={initial.number} />
            ) : null}
          </>
        }
      />
      <ExpenseForm initial={initial}>
        <Panel title="History">
          <Timeline entries={activities} />
        </Panel>
      </ExpenseForm>
    </div>
  );
}
