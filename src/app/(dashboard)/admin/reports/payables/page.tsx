// src/app/(dashboard)/admin/reports/payables/page.tsx
// What we owe suppliers, how late it is, and which bills to pay.

import type { Metadata } from "next";
import { Suspense } from "react";
import { ageParts, OpenLines } from "@/components/admin/accounts/open-list";
import { money, ReportFrame } from "@/components/admin/accounts/report-parts";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import {
  FigureBox,
  FigureRow,
  SplitCard,
} from "@/components/admin/shared/lists/figure-cards";
import {
  EmptyState,
  ListCard,
} from "@/components/admin/shared/lists/list-page";
import { payables } from "@/lib/admin/accounts/reports";
import { requireAdmin } from "@/lib/auth/session";
import { formatDay } from "@/lib/dates";
import { readPeriod } from "@/lib/reports/period";
import { one } from "@/lib/search-params";
import { plural } from "@/lib/todo/todo";

export const metadata: Metadata = { title: "Bills to pay" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function PayablesPage(props: Props) {
  // Session and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton cards />}>
      <PayablesView {...props} />
    </Suspense>
  );
}

async function PayablesView({ searchParams }: Props) {
  const sp = await searchParams;
  const staff = await requireAdmin();
  const period = readPeriod({
    period: one(sp.period),
    from: one(sp.from),
    to: one(sp.to),
  });
  const data = await payables();

  return (
    <ReportFrame
      report="payables"
      title="Bills to pay"
      description={`Suppliers' unpaid bills as of today, ${formatDay(data.today)}`}
      period={period}
      dated={false}
    >
      <FigureRow>
        <SplitCard
          label="You owe suppliers"
          count={data.total}
          figure={money(data.total)}
          what={`on ${plural(data.items.length, "unpaid bill")}`}
          parts={ageParts(data.bands)}
        />
        <FigureBox label="Late" value={money(data.late)} empty={!data.late}>
          Past the due date
        </FigureBox>
        <FigureBox
          label="Due within 7 days"
          value={money(data.soon)}
          empty={!data.soon}
        >
          Not late yet
        </FigureBox>
        <FigureBox
          label="Advances paid"
          value={money(data.advance)}
          empty={!data.advance}
        >
          For goods or bills not here yet
        </FigureBox>
      </FigureRow>
      <ListCard>
        {data.rows.length ? (
          <OpenLines
            of="supplier"
            rows={data.rows}
            items={data.items}
            today={data.today}
            sender={staff.name}
          />
        ) : (
          <EmptyState
            title="No bills to pay"
            text="Purchases show here once the goods or the bill arrive, until they are paid in full."
          />
        )}
      </ListCard>
    </ReportFrame>
  );
}
