// src/app/(dashboard)/admin/money/start/page.tsx
// The day the books start and what each account had in it. Admins only.
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { StartForm } from "@/components/admin/accounts/money-forms";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { PageHeader } from "@/components/admin/shared/page/page-header";
import { Panel } from "@/components/admin/shared/page/panel";
import { startValues } from "@/lib/admin/accounts/money";

export const metadata: Metadata = { title: "Opening balances" };

export default function StartPage() {
  // The session is read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton form />}>
      <StartView />
    </Suspense>
  );
}

const link = "font-medium text-primary underline-offset-2 hover:underline";

async function StartView() {
  const initial = await startValues();
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={{ href: "/admin/money", label: "Money accounts" }}
        title="Opening balances"
        description="Where the account balances and the balance sheet start from."
      />
      <StartForm initial={initial}>
        <Panel
          title="What else was there on that day?"
          description="For a complete balance sheet, enter each with its old date. None of it changes the balances above."
        >
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
            <li>
              Customers who still owed you: their{" "}
              <Link href="/admin/invoices/new" className={link}>
                unpaid invoices
              </Link>
            </li>
            <li>
              Suppliers you still owed: their{" "}
              <Link href="/admin/purchases/new" className={link}>
                unpaid bills
              </Link>
            </li>
            <li>
              <Link href="/admin/money/moves/new?kind=LOAN_IN" className={link}>
                Loans
              </Link>{" "}
              still to pay back, and{" "}
              <Link
                href="/admin/money/moves/new?kind=ASSET_BOUGHT"
                className={link}
              >
                equipment and deposits
              </Link>{" "}
              at what they&apos;re worth now
            </li>
            <li>
              Goods on the shelf: a{" "}
              <Link href="/admin/stock" className={link}>
                stock count
              </Link>{" "}
              with what each unit cost
            </li>
          </ul>
        </Panel>
      </StartForm>
    </div>
  );
}
