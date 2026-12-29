// src/app/(dashboard)/admin/page.tsx
// Overview: this month's money against the target (admins), the deals in hand by stage, what
// needs attention, money expected, how quotations end, the biggest customers and products
// (admins), and the latest orders and leads. The money loads on its own, so the rest isn't
// kept waiting.

import type { Metadata } from "next";
import { Suspense } from "react";
import { ActivityChart } from "@/components/admin/overview/activity-chart";
import { Attention, Latest } from "@/components/admin/overview/attention";
import {
  MoneyExpected,
  MoneyToday,
  QuotationSuccess,
  TopList,
} from "@/components/admin/overview/money-expected";
import {
  DealPipeline,
  MoneyFigures,
} from "@/components/admin/overview/money-figures";
import { OverviewCharts } from "@/components/admin/overview/overview-charts";
import { Loading } from "@/components/admin/overview/parts";
import { StatusBadge } from "@/components/admin/shared/page/badges";
import {
  getMoneyOverview,
  type MoneyOverview,
} from "@/lib/admin/overview/money-overview";
import { getOverview } from "@/lib/admin/overview/overview";
import { formatAgo } from "@/lib/admin/shared/format";
import { leadStatusName, orderStatusName } from "@/lib/admin/shared/labels";
import { getTodo } from "@/lib/admin/todo/todo";
import { formatPrice } from "@/lib/catalog/format";

export const metadata: Metadata = {
  // The layout template only applies to child pages, so set the full title here
  title: { absolute: "Overview | SIRC back office" },
};

export default function AdminHome() {
  // The session and data are read inside <Suspense> so navigation stays instant
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[88rem] space-y-5" aria-busy="true">
          <span className="sr-only">Loading…</span>
          <Loading className="h-60" />
          <Loading className="h-48" />
          <Loading className="h-96" />
        </div>
      }
    >
      <AdminHomeView />
    </Suspense>
  );
}

async function AdminHomeView() {
  const [o, todo] = await Promise.all([getOverview(), getTodo()]);
  const now = new Date();
  // One read, awaited by each money section inside its own boundary
  const money = o.staff.role === "ADMIN" ? getMoneyOverview() : null;

  return (
    <div className="mx-auto max-w-[88rem] space-y-5">
      {/* The top bar shows the page name */}
      <h1 className="sr-only">Overview</h1>

      {money ? (
        <Suspense fallback={<Loading className="h-60" />}>
          <Figures money={money} />
        </Suspense>
      ) : null}
      <DealPipeline p={o.pipeline} />

      <div className="grid gap-5 xl:grid-cols-3">
        <div className="min-w-0 xl:col-span-2">
          {money ? (
            <Suspense fallback={<Loading className="h-96" />}>
              <Charts money={money} days={o.daily} />
            </Suspense>
          ) : (
            <ActivityChart data={o.daily} />
          )}
        </div>
        <Attention todo={todo} />
      </div>

      {money ? (
        <Suspense
          fallback={
            <div className="grid gap-5 xl:grid-cols-3">
              <Loading className="h-80 xl:col-span-2" />
              <Loading className="h-80" />
            </div>
          }
        >
          <Cash money={money} />
        </Suspense>
      ) : null}

      {money ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          <div className="min-w-0 md:max-xl:col-span-2">
            <QuotationSuccess r={o.results} />
          </div>
          <Suspense
            fallback={
              <>
                <Loading className="h-96" />
                <Loading className="h-96" />
              </>
            }
          >
            <Biggest money={money} />
          </Suspense>
        </div>
      ) : null}

      <div
        className={`grid items-start gap-5 md:grid-cols-2 ${money ? "" : "xl:grid-cols-3"}`}
      >
        {money ? null : <QuotationSuccess r={o.results} />}
        <Latest
          title="Latest orders"
          href="/admin/orders"
          empty="No orders yet."
          rows={o.recentOrders.map((r) => ({
            href: `/admin/orders/${r.id}`,
            name: r.name,
            code: r.number,
            when: formatAgo(r.createdAt, now.getTime()),
            amount: formatPrice(r.total),
            badge: (
              <StatusBadge
                status={r.status}
                label={orderStatusName[r.status]}
              />
            ),
          }))}
        />
        <Latest
          title="Latest leads"
          href="/admin/leads"
          empty="No leads yet."
          rows={o.recentLeads.map((r) => ({
            href: `/admin/leads/${r.id}`,
            name: r.company || r.name,
            code: r.reference,
            when: formatAgo(r.createdAt, now.getTime()),
            badge: (
              <StatusBadge status={r.status} label={leadStatusName[r.status]} />
            ),
          }))}
        />
      </div>
    </div>
  );
}

type Money = { money: Promise<MoneyOverview> };

const Figures = async ({ money }: Money) => <MoneyFigures m={await money} />;

async function Cash({ money }: Money) {
  const m = await money;
  return (
    <div className="grid gap-5 xl:grid-cols-3">
      <div className="min-w-0 xl:col-span-2">
        <MoneyExpected m={m} />
      </div>
      <MoneyToday m={m} />
    </div>
  );
}

async function Biggest({ money }: Money) {
  const m = await money;
  return (
    <>
      <TopList
        title="Top customers"
        unit="invoice"
        rows={m.topCustomers}
        range={m.range}
      />
      <TopList
        title="Top products"
        unit="unit"
        rows={m.topProducts}
        range={m.range}
      />
    </>
  );
}

async function Charts({
  money,
  days,
}: Money & { days: Awaited<ReturnType<typeof getOverview>>["daily"] }) {
  return <OverviewCharts months={(await money).chart} days={days} />;
}
