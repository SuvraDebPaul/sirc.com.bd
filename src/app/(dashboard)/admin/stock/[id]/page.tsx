// src/app/(dashboard)/admin/stock/[id]/page.tsx
// One product's stock: how many are here, promised and on the way, each unit's serial number,
// everything that moved, and the form to count or correct it.

import {
  ClipboardCheck,
  History,
  ImageOff,
  PackageOpen,
  PencilLine,
  ScanLine,
  Settings2,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import {
  SerialTools,
  StockChangeForm,
  StockSettings,
} from "@/components/admin/stock-forms";
import {
  StockNotice,
  UnitBadge,
  UnitTrail,
} from "@/components/admin/stock-parts";
import { btn, card } from "@/components/admin/styles";
import { Thumb } from "@/components/admin/thumb";
import { PageHeader, Panel, Pill } from "@/components/admin/ui";
import { stockStatusName } from "@/lib/admin/labels";
import { getStockItem } from "@/lib/admin/stock";
import { formatPrice } from "@/lib/catalog/format";
import { formatDay } from "@/lib/quotations/dates";
import { available } from "@/lib/stock/stock";
import { cn } from "@/lib/utils";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Product stock" };

const num = (n: number) => n.toLocaleString("en-US");

export default function StockItemPage(props: Props) {
  // Session and params are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <StockItemView {...props} />
    </Suspense>
  );
}

async function StockItemView({ params }: Props) {
  const { id } = await params;
  const p = await getStockItem(id);
  if (!p) notFound();
  const { level } = p;
  const shelf = p.units.filter((u) => u.state === "SHELF");
  const picked = p.units.filter((u) => u.state === "PICKED").length;
  // Units here first, then the ones that left
  const order = { SHELF: 0, PICKED: 1, EXPECTED: 2, OUT: 3, REMOVED: 4 };
  const units = [...p.units].sort((a, b) => order[a.state] - order[b.state]);
  const figures = [
    {
      label: "In stock",
      value: level.counted ? num(level.onHand) : "Not counted",
      bad: level.counted && level.onHand < 0,
    },
    { label: "Promised", value: num(level.promised) },
    {
      label: "Free to sell",
      value: level.counted ? num(available(level)) : "—",
      bad: level.counted && available(level) < 0,
    },
    { label: "On the way", value: num(level.incoming) },
  ];

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        back={{ href: "/admin/stock", label: "Stock" }}
        media={
          <span className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-2xl border bg-white shadow-xs">
            {p.image ? (
              <Thumb
                src={p.image}
                alt=""
                width={128}
                className="size-full object-contain p-1.5"
              />
            ) : (
              <ImageOff
                className="size-6 text-muted-foreground/60"
                aria-hidden="true"
              />
            )}
          </span>
        }
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span className="min-w-0 break-words">{p.name}</span>
            {p.low ? <Pill tone="amber">Running low</Pill> : null}
          </span>
        }
        description={[
          p.detail,
          `Website shows: ${stockStatusName[p.stockStatus]}`,
        ]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <Link href={`/admin/products/${p.id}`} className={btn}>
            <PencilLine className="size-4" aria-hidden="true" />
            Edit product
          </Link>
        }
      />

      <section
        aria-label="Stock now"
        className={cn(
          card,
          "mb-6 grid grid-cols-2 divide-x divide-y overflow-hidden sm:grid-cols-4 sm:divide-y-0",
        )}
      >
        {figures.map((f) => (
          <div key={f.label} className="px-5 py-4">
            <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
              {f.label}
            </p>
            <p
              className={cn(
                "mt-1 font-heading text-xl font-semibold tabular-nums",
                f.bad && "text-destructive",
              )}
            >
              {f.value}
            </p>
          </div>
        ))}
      </section>

      {p.problems.length ? (
        <div className="mb-6">
          <StockNotice title="Needs fixing" items={p.problems}>
            {p.challansMissing.length ? (
              <p className="mt-2">
                Add them on{" "}
                {p.challansMissing.slice(0, 8).map((d, i) => (
                  <span key={d.id}>
                    {i ? ", " : ""}
                    <Link
                      href={`/admin/deliveries/${d.id}#serials`}
                      className="font-mono font-semibold underline underline-offset-2"
                    >
                      {d.number}
                    </Link>
                  </span>
                ))}
              </p>
            ) : null}
          </StockNotice>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-6">
          {p.incoming.length || p.promised.length ? (
            <Panel title="Coming and going" icon={PackageOpen}>
              <ul className="-my-2 divide-y text-sm">
                {p.incoming.map((i) => (
                  <li
                    key={i.line}
                    className="flex justify-between gap-4 py-2.5"
                  >
                    <span className="min-w-0">
                      <Link
                        href={`/admin/purchases/${i.id}`}
                        className="font-mono text-[13px] font-semibold text-primary hover:underline"
                      >
                        {i.number}
                      </Link>{" "}
                      from {i.supplier.name}
                      {i.expectedDate ? (
                        <span className="block text-xs text-muted-foreground">
                          Expected {formatDay(i.expectedDate)}
                        </span>
                      ) : null}
                    </span>
                    <span className="shrink-0 font-medium text-emerald-700 tabular-nums">
                      +{num(i.quantity)}
                    </span>
                  </li>
                ))}
                {p.promised.map((o, i) => (
                  <li
                    key={`${o.id}-${i}`}
                    className="flex justify-between gap-4 py-2.5"
                  >
                    <span className="min-w-0">
                      <Link
                        href={`/admin/orders/${o.id}`}
                        className="font-mono text-[13px] font-semibold text-primary hover:underline"
                      >
                        {o.number}
                      </Link>{" "}
                      for {o.company || o.name}
                    </span>
                    <span className="shrink-0 font-medium tabular-nums">
                      −{num(o.quantity)}
                    </span>
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}

          {p.serials || units.length ? (
            <Panel
              title="Serial numbers"
              icon={ScanLine}
              description={`${shelf.length} on the shelf${picked ? `, ${picked} picked` : ""}`}
              bodyClassName="p-0"
            >
              {units.length ? (
                <ul className="max-h-[32rem] divide-y overflow-y-auto">
                  {units.map((u) => (
                    <li
                      key={u.id}
                      className="flex items-start justify-between gap-3 px-5 py-3"
                    >
                      <div className="min-w-0">
                        <p className="font-mono text-sm font-semibold break-all">
                          {u.serial}
                        </p>
                        <UnitTrail unit={u} />
                      </div>
                      <span className="flex shrink-0 items-center gap-1">
                        <UnitBadge state={u.state} />
                        {u.id && !u.delivery ? (
                          <SerialTools
                            id={u.id}
                            serial={u.serial}
                            canDelete={p.isAdmin}
                          />
                        ) : null}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="p-5 text-sm text-muted-foreground">
                  None yet. Enter them with a stock count, or on the purchase
                  when goods arrive.
                </p>
              )}
            </Panel>
          ) : null}

          <Panel title="What moved" icon={History}>
            {p.history.length ? (
              <ul className="-my-2 divide-y text-sm">
                {p.history.map((h) => (
                  <li key={h.key} className="flex justify-between gap-4 py-2.5">
                    <div className="min-w-0">
                      {h.href ? (
                        <Link
                          href={h.href}
                          className="font-mono text-[13px] font-semibold text-primary hover:underline"
                        >
                          {h.label}
                        </Link>
                      ) : (
                        <span className="font-medium">{h.label}</span>
                      )}
                      <p className="text-xs text-muted-foreground">
                        {[formatDay(h.date), h.detail]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                      {h.serials ? (
                        <p className="font-mono text-xs break-all text-muted-foreground">
                          {h.serials.split("\n").join(", ")}
                        </p>
                      ) : null}
                    </div>
                    <span
                      className={cn(
                        "shrink-0 font-medium tabular-nums",
                        h.quantity > 0 && "text-emerald-700",
                      )}
                    >
                      {h.quantity > 0
                        ? `+${num(h.quantity)}`
                        : h.quantity < 0
                          ? `−${num(-h.quantity)}`
                          : "0"}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                Nothing yet. Start with a count of what&apos;s on the shelf.
              </p>
            )}
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel
            title={level.counted ? "Count or correct" : "Enter your stock"}
            icon={ClipboardCheck}
          >
            <StockChangeForm
              productId={p.id}
              onHand={level.onHand}
              counted={level.counted}
              serials={p.serials}
              shelf={shelf.map((u) => u.serial)}
              picked={picked}
              version={[
                level.onHand,
                p.history.length,
                p.serials,
                ...units.map((u) => `${u.serial}${u.state}`),
              ].join(" ")}
            />
          </Panel>
          <Panel title="Settings" icon={Settings2}>
            <StockSettings
              key={`${p.serials}-${p.reorderLevel}`}
              productId={p.id}
              serials={p.serials}
              reorderLevel={p.reorderLevel}
            />
          </Panel>
          {p.isAdmin ? (
            <Panel title="Value">
              <p className="text-sm">
                {p.cost ? (
                  <>
                    <span className="font-semibold tabular-nums">
                      {formatPrice(p.cost.total)}
                    </span>{" "}
                    <span className="text-muted-foreground">
                      at an average of {formatPrice(p.cost.unit)} each
                    </span>
                  </>
                ) : (
                  <span className="text-muted-foreground">
                    No cost known yet. It comes from purchases, or the cost you
                    enter with a count.
                  </span>
                )}
              </p>
              <p className="mt-2 text-xs text-muted-foreground">
                Only admins see this.
              </p>
            </Panel>
          ) : null}
        </div>
      </div>
    </div>
  );
}
