// src/app/(dashboard)/admin/stock/[id]/page.tsx
// One product's stock: how many are here, promised and on the way, each unit's serial number,
// everything that moved, and the form to count or correct it.

import { ClipboardCheck, PencilLine, ShoppingCart } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { DocRow, DocRows } from "@/components/admin/shared/lists/doc-rows";
import { Pill } from "@/components/admin/shared/page/badges";
import { Panel } from "@/components/admin/shared/page/panel";
import {
  Facts,
  heroButton,
  heroPrimary,
  RecordHero,
} from "@/components/admin/shared/page/record-hero";
import {
  SerialTools,
  StockChangeForm,
  StockSettings,
} from "@/components/admin/stock/stock-forms";
import {
  StockNotice,
  UnitBadge,
  UnitTrail,
} from "@/components/admin/stock/stock-parts";
import { stockStatusName } from "@/lib/admin/shared/labels";
import { getStockItem } from "@/lib/admin/stock/stock";
import { formatPrice } from "@/lib/catalog/format";
import { formatDay } from "@/lib/dates";
import { available, stockState } from "@/lib/stock/stock";
import { cn } from "@/lib/utils";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Product stock" };

const num = (n: number) => n.toLocaleString("en-US");

export default function StockItemPage(props: Props) {
  // Session and params are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton record />}>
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
  const state = stockState(p);
  const free = available(level);
  // What's already on order may be enough
  const buy = p.low && !level.incoming;

  return (
    <div className="mx-auto max-w-[88rem]">
      <RecordHero
        back={{ href: "/admin/stock", label: "Stock" }}
        title={p.name}
        image={p.image}
        badge={<Pill tone={state.tone}>{state.label}</Pill>}
        description={[
          p.detail,
          `Website shows: ${stockStatusName[p.stockStatus]}`,
        ]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <>
            <Link href={`/admin/products/${p.id}`} className={heroButton}>
              <PencilLine className="size-4" aria-hidden="true" />
              Edit product
            </Link>
            <Link
              href={`/admin/purchases/new?product=${p.id}`}
              className={buy ? heroPrimary : heroButton}
            >
              <ShoppingCart className="size-4" aria-hidden="true" />
              Buy more
            </Link>
            <a href="#count" className={buy ? heroButton : heroPrimary}>
              <ClipboardCheck className="size-4" aria-hidden="true" />
              {level.counted ? "Count or correct" : "Enter stock"}
            </a>
          </>
        }
        facts={[
          {
            label: "In stock",
            value: level.counted ? num(level.onHand) : "Not counted",
          },
          { label: "Promised on orders", value: num(level.promised) },
          {
            label: free < 0 && level.counted ? "Short by" : "Free to sell",
            value: level.counted ? num(Math.abs(free)) : "Not known",
          },
          { label: "On the way", value: num(level.incoming) },
        ]}
      />

      {p.problems.length ? (
        <div className="mb-5">
          <StockNotice title="Needs fixing" items={p.problems}>
            {p.challansMissing.length ? (
              <p className="mt-2">
                Add them on{" "}
                {p.challansMissing.slice(0, 8).map((d, i) => (
                  <span key={d.id}>
                    {i ? ", " : ""}
                    <Link
                      href={`/admin/deliveries/${d.id}#serials`}
                      className="font-semibold underline underline-offset-2"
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

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 space-y-5">
          {p.incoming.length || p.promised.length ? (
            <Panel title="Coming and going" bodyClassName="p-2">
              <DocRows>
                {p.incoming.map((i) => (
                  <DocRow
                    key={i.line}
                    href={`/admin/purchases/${i.id}`}
                    title={i.number}
                    note={`From ${i.supplier.name}${i.expectedDate ? `, expected ${formatDay(i.expectedDate)}` : ""}`}
                  >
                    <span className="font-semibold text-emerald-700 tabular-nums">
                      +{num(i.quantity)}
                    </span>
                  </DocRow>
                ))}
                {p.promised.map((o, i) => (
                  <DocRow
                    key={`${o.id}-${i}`}
                    href={`/admin/orders/${o.id}`}
                    title={o.number}
                    note={`For ${o.company || o.name}`}
                  >
                    <span className="font-semibold tabular-nums">
                      −{num(o.quantity)}
                    </span>
                  </DocRow>
                ))}
              </DocRows>
            </Panel>
          ) : null}

          {p.serials || units.length ? (
            <Panel
              title="Serial numbers"
              description={`${shelf.length} on the shelf${picked ? `, ${picked} picked` : ""}`}
              bodyClassName="p-0"
            >
              {units.length ? (
                <ul className="max-h-[32rem] overflow-y-auto p-2">
                  {units.map((u) => (
                    <li
                      key={u.id}
                      className="flex items-start justify-between gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-[#f9f7f7]"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold break-all tabular-nums">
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

          <Panel title="What moved" bodyClassName="p-2">
            {p.history.length ? (
              <ul>
                {p.history.map((h) => (
                  <li
                    key={h.key}
                    className="relative flex items-center justify-between gap-4 rounded-xl px-3 py-2.5 text-sm transition-colors hover:bg-[#f9f7f7]"
                  >
                    <div className="min-w-0">
                      {h.href ? (
                        <Link
                          href={h.href}
                          className="font-semibold tabular-nums outline-none after:absolute after:inset-0 after:rounded-xl hover:text-primary focus-visible:after:ring-2 focus-visible:after:ring-ring"
                        >
                          {h.label}
                        </Link>
                      ) : (
                        <span className="font-semibold">{h.label}</span>
                      )}
                      <p className="text-[13px] text-muted-foreground">
                        {[formatDay(h.date), h.detail]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                      {h.serials ? (
                        <p className="text-[13px] break-all text-muted-foreground">
                          Serial numbers {h.serials.split("\n").join(", ")}
                        </p>
                      ) : null}
                    </div>
                    <span
                      className={cn(
                        "shrink-0 font-semibold tabular-nums",
                        h.quantity > 0 && "text-emerald-700",
                      )}
                    >
                      {h.quantity > 0
                        ? `+${num(h.quantity)}`
                        : h.quantity < 0
                          ? `−${num(-h.quantity)}`
                          : "No change"}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                Nothing yet. Start with a count of what&apos;s on the shelf.
              </p>
            )}
          </Panel>
        </div>

        <div className="min-w-0 space-y-5">
          <Panel
            id="count"
            title={level.counted ? "Count or correct" : "Enter your stock"}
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
          <Panel title="Settings">
            <StockSettings
              key={`${p.serials}-${p.reorderLevel}`}
              productId={p.id}
              serials={p.serials}
              reorderLevel={p.reorderLevel}
            />
          </Panel>
          {p.isAdmin ? (
            <Panel title="Value" description="Only admins see this.">
              {p.cost ? (
                <Facts
                  items={[
                    { label: "In stock", value: formatPrice(p.cost.total) },
                    {
                      label: "Average cost of one",
                      value: formatPrice(p.cost.unit),
                    },
                  ]}
                />
              ) : (
                <p className="text-sm text-muted-foreground">
                  No cost known yet. It comes from purchases, or the cost you
                  enter with a count.
                </p>
              )}
            </Panel>
          ) : null}
        </div>
      </div>
    </div>
  );
}
