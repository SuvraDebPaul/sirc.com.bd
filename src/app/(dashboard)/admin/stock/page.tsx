// src/app/(dashboard)/admin/stock/page.tsx
// What's on the shelf, promised and on the way, and finding one unit by its serial number.

import { Boxes, ImageOff, ScanLine } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { UnitBadge, UnitTrail } from "@/components/admin/stock-parts";
import { card } from "@/components/admin/styles";
import { Thumb } from "@/components/admin/thumb";
import {
  EmptyState,
  PageHeader,
  Pagination,
  Panel,
  Pill,
  SearchBox,
  StatusTabs,
  TableFrame,
} from "@/components/admin/ui";
import { listStock, stockViewName, stockViews } from "@/lib/admin/stock";
import { formatPrice } from "@/lib/catalog/format";
import { available } from "@/lib/stock/stock";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Stock" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const num = (n: number) => n.toLocaleString("en-US");

export default function StockPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <StockView {...props} />
    </Suspense>
  );
}

async function StockView({ searchParams }: Props) {
  const sp = await searchParams;
  const q = one(sp.q)?.trim() || undefined;
  const data = await listStock({
    q,
    page: one(sp.page),
    status: one(sp.status),
  });
  const cards: {
    label: string;
    value: string;
    note: string;
    warn?: boolean;
  }[] = [
    {
      label: "In stock",
      value: `${num(data.units)} unit${data.units === 1 ? "" : "s"}`,
      note: `${num(data.counts.IN)} product${data.counts.IN === 1 ? "" : "s"}`,
    },
    ...(data.value
      ? [
          {
            label: "Stock value",
            value: formatPrice(data.value.taka),
            note: data.value.uncosted
              ? `${data.value.uncosted} product${data.value.uncosted === 1 ? " has" : "s have"} no cost yet`
              : "At average cost",
          },
        ]
      : []),
    {
      label: "Running low",
      value: num(data.counts.LOW),
      note: "At or below their warning level",
      warn: data.counts.LOW > 0,
    },
    {
      label: "Needs fixing",
      value: num(data.counts.FIX),
      note: "Below zero, or serial numbers missing",
      warn: data.counts.FIX > 0,
    },
  ];

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        section="/admin/stock"
        title="Stock"
        description="Goods come in when a purchase is received and go out when a challan is dispatched. The website's availability is set on each product."
      />
      <section
        aria-label="Summary"
        className={cn(
          card,
          "mb-6 grid divide-y sm:divide-x sm:divide-y-0",
          cards.length === 4 ? "sm:grid-cols-4" : "sm:grid-cols-3",
        )}
      >
        {cards.map((c) => (
          <div key={c.label} className="px-5 py-4">
            <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
              {c.label}
            </p>
            <p
              className={cn(
                "mt-1 font-heading text-xl font-semibold tabular-nums",
                c.warn && "text-amber-700",
              )}
            >
              {c.value}
            </p>
            <p className="text-xs text-muted-foreground">{c.note}</p>
          </div>
        ))}
      </section>

      <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <StatusTabs
          base="/admin/stock"
          statuses={stockViews}
          names={stockViewName}
          counts={data.counts}
          current={data.view}
          allCount={data.all}
          q={q}
        />
        <SearchBox
          action="/admin/stock"
          q={q}
          status={data.view}
          placeholder="Any product, or a serial number"
        />
      </div>

      {data.serials.length ? (
        <Panel
          title="Serial numbers"
          icon={ScanLine}
          className="mb-6"
          bodyClassName="p-0"
        >
          <ul className="divide-y">
            {data.serials.map((u) => (
              <li
                key={`${u.product.id ?? u.product.name}-${u.serial}-${u.delivery?.id}`}
                className="flex flex-wrap items-start justify-between gap-3 px-5 py-3.5"
              >
                <div className="min-w-0">
                  <p className="font-mono text-sm font-semibold">{u.serial}</p>
                  {u.product.id ? (
                    <Link
                      href={`/admin/stock/${u.product.id}`}
                      className="text-sm hover:text-primary hover:underline"
                    >
                      {u.product.name}
                    </Link>
                  ) : (
                    <p className="text-sm">{u.product.name}</p>
                  )}
                  <div className="mt-1">
                    <UnitTrail unit={u} />
                  </div>
                </div>
                <UnitBadge state={u.state} />
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}

      {data.rows.length ? (
        <TableFrame>
          <thead>
            <tr>
              <th scope="col">Product</th>
              <th scope="col" className="text-right">
                In stock
              </th>
              <th
                scope="col"
                className="text-right"
                title="On confirmed sales orders, not sent yet"
              >
                Promised
              </th>
              <th scope="col" className="text-right">
                Free to sell
              </th>
              <th
                scope="col"
                className="text-right"
                title="Ordered from suppliers, not received yet"
              >
                On the way
              </th>
              <th scope="col">Notes</th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((r) => (
              <tr key={r.id} className="relative">
                <td>
                  <span className="flex items-center gap-3">
                    <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg border bg-white">
                      {r.image ? (
                        <Thumb
                          src={r.image}
                          alt=""
                          width={80}
                          className="size-full object-contain p-1"
                        />
                      ) : (
                        <ImageOff
                          className="size-4 text-muted-foreground/60"
                          aria-hidden="true"
                        />
                      )}
                    </span>
                    <span className="min-w-0">
                      <Link
                        href={`/admin/stock/${r.id}`}
                        className="line-clamp-2 font-medium after:absolute after:inset-0 hover:text-primary hover:underline"
                      >
                        {r.name}
                      </Link>
                      {r.detail ? (
                        <span className="block text-xs text-muted-foreground">
                          {r.detail}
                        </span>
                      ) : null}
                    </span>
                  </span>
                </td>
                <td
                  className={cn(
                    "text-right font-semibold tabular-nums",
                    r.level.counted && r.level.onHand < 0 && "text-destructive",
                  )}
                >
                  {r.level.counted ? (
                    num(r.level.onHand)
                  ) : (
                    <span className="text-xs font-normal whitespace-nowrap text-muted-foreground">
                      Not counted
                    </span>
                  )}
                </td>
                <td className="text-right tabular-nums">
                  {r.level.promised ? num(r.level.promised) : "—"}
                </td>
                <td className="text-right tabular-nums">
                  {r.level.counted ? num(available(r.level)) : "—"}
                </td>
                <td className="text-right tabular-nums">
                  {r.level.incoming ? num(r.level.incoming) : "—"}
                </td>
                <td>
                  <span className="flex flex-wrap gap-1.5">
                    {r.problems.length ? (
                      <span title={r.problems.join(" ")}>
                        <Pill tone="red">Needs fixing</Pill>
                      </span>
                    ) : null}
                    {r.low ? <Pill tone="amber">Low</Pill> : null}
                    {r.serials ? <Pill tone="gray">Serial numbers</Pill> : null}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </TableFrame>
      ) : data.serials.length ? null : (
        <EmptyState
          icon={Boxes}
          title={
            q
              ? "No products match"
              : data.view
                ? "Nothing here"
                : "No stock recorded yet"
          }
          text={
            q
              ? "Try the model number, or part of the name."
              : data.view
                ? "Pick another tab to see other products."
                : "Search for a product you have on the shelf, open it and enter how many you counted. Purchases you mark received are added by themselves."
          }
        />
      )}
      <Pagination
        base="/admin/stock"
        page={data.page}
        pages={data.pages}
        total={data.total}
        query={{ q, status: data.view }}
      />
    </div>
  );
}
