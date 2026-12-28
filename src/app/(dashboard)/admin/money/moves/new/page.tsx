// src/app/(dashboard)/admin/money/moves/new/page.tsx
// Record a transfer, owner's money, a loan, tax paid or equipment (?kind=, ?account=).
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MoneyMoveForm } from "@/components/admin/money-forms";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { PageHeader } from "@/components/admin/ui";
import { moneyMoveValues } from "@/lib/admin/money";

export const metadata: Metadata = { title: "Record money" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default function NewMoneyMovePage(props: Props) {
  // Session and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
      <NewMoneyMoveView {...props} />
    </Suspense>
  );
}

async function NewMoneyMoveView({ searchParams }: Props) {
  const sp = await searchParams;
  const initial = await moneyMoveValues({
    kind: one(sp.kind),
    account: one(sp.account),
  });
  if (!initial) notFound();
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={{ href: "/admin/money", label: "Money accounts" }}
        title="Record money"
        description="For money that isn't a customer's payment, a supplier's payment or an expense."
      />
      <MoneyMoveForm initial={initial} />
    </div>
  );
}
