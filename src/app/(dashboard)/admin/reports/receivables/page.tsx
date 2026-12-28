// src/app/(dashboard)/admin/reports/receivables/page.tsx
// Who owes us, how late it is, and which invoices to collect.
import type { Metadata } from "next";
import { Suspense } from "react";
import {
  FigureBox,
  FigureRow,
  SplitCard,
} from "@/components/admin/figure-cards";
import { ageParts, OpenLines } from "@/components/admin/open-list";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { money, ReportFrame } from "@/components/admin/report-parts";
import { EmptyState, ListCard } from "@/components/admin/ui";
import { receivables } from "@/lib/admin/reports";
import { requireAdmin } from "@/lib/auth/session";
import { formatDay } from "@/lib/quotations/dates";
import { readPeriod } from "@/lib/reports/period";
import { plural } from "@/lib/todo/todo";

export const metadata: Metadata = { title: "Customers owe" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default function ReceivablesPage(props: Props) {
  // Session and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton cards />}>
      <ReceivablesView {...props} />
    </Suspense>
  );
}

async function ReceivablesView({ searchParams }: Props) {
  const sp = await searchParams;
  const staff = await requireAdmin();
  const period = readPeriod({
    period: one(sp.period),
    from: one(sp.from),
    to: one(sp.to),
  });
  const data = await receivables();

  return (
    <ReportFrame
      report="receivables"
      title="Customers owe"
      description={`Unpaid invoices as of today, ${formatDay(data.today)}`}
      period={period}
      dated={false}
    >
      <FigureRow>
        <SplitCard
          label="Customers owe you"
          count={data.total}
          figure={money(data.total)}
          what={`on ${plural(data.items.length, "unpaid invoice")}`}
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
          label="Advances you hold"
          value={money(data.advance)}
          empty={!data.advance}
        >
          Paid, but not on an invoice yet
        </FigureBox>
      </FigureRow>
      <ListCard>
        {data.rows.length ? (
          <OpenLines
            of="customer"
            rows={data.rows}
            items={data.items}
            today={data.today}
            sender={staff.name}
          />
        ) : (
          <EmptyState
            title="No customer owes you money"
            text="Sent invoices show here until they are paid in full."
          />
        )}
      </ListCard>
    </ReportFrame>
  );
}
