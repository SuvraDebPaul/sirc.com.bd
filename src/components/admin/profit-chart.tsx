// src/components/admin/profit-chart.tsx
// Sales and profit per month (grouped columns, one taka axis; a loss hangs below the zero
// line), with a hover and keyboard tooltip and a table view. Same palette and behaviour as
// the Overview's activity chart: blue = sales, orange = profit.
"use client";

import { BarChart3, Table2 } from "lucide-react";
import { type ReactNode, useState } from "react";
import { formatPrice } from "@/lib/catalog/format";
import { cn } from "@/lib/utils";
import { panel } from "./styles";

export type ProfitMonth = { label: string; sales: number; profit: number };

const SERIES = [
  { key: "sales", label: "Sales", swatch: "bg-(--series-1)" },
  { key: "profit", label: "Profit", swatch: "bg-(--series-2)" },
] as const;

const money = (n: number) => `${n < 0 ? "−" : ""}${formatPrice(Math.abs(n))}`;

/** Axis labels in lakh and crore: 250000 → "2.5L". */
const short = (n: number) => {
  const abs = Math.abs(n);
  const [d, unit] =
    abs >= 1e7
      ? [1e7, "Cr"]
      : abs >= 1e5
        ? [1e5, "L"]
        : abs >= 1e3
          ? [1e3, "k"]
          : [1, ""];
  return `${n < 0 ? "−" : ""}${Number((abs / d).toFixed(2))}${unit}`;
};

/** Clean steps (1, 2, 5 × 10ⁿ) from below the lowest value to above the highest. */
function scale(min: number, max: number) {
  const rough = Math.max(max - min, 4) / 4;
  const pow = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((m) => m * pow).find((s) => s >= rough) ?? pow;
  const low = Math.floor(min / step) * step;
  const high = Math.max(step, Math.ceil(max / step) * step);
  const ticks: number[] = [];
  for (let t = low; t <= high + step / 2; t += step) ticks.push(t);
  return { low, high, ticks };
}

export function ProfitChart({
  data,
  tabs,
}: {
  data: ProfitMonth[];
  /** Shown in place of the title, when the card switches between charts. */
  tabs?: ReactNode;
}) {
  const [view, setView] = useState<"chart" | "table">("chart");
  const [hover, setHover] = useState<number | null>(null);
  const values = data.flatMap((d) => [d.sales, d.profit]);
  const empty = values.every((v) => v === 0);
  const { low, high, ticks } = scale(
    Math.min(0, ...values),
    Math.max(0, ...values),
  );
  const pct = (n: number) => `${(n / (high - low)) * 100}%`;
  const at = (n: number) => pct(n - low);
  const last = data.length - 1;
  // Labels would run into each other on a long range
  const every = Math.ceil(data.length / 12);
  const total = (k: "sales" | "profit") => data.reduce((n, d) => n + d[k], 0);

  return (
    <section
      aria-labelledby="profit-chart-title"
      className={cn(
        panel,
        "flex h-full flex-col [--series-1:#257de0] [--series-2:#f47230] dark:[--series-1:#338ced] dark:[--series-2:#e76624]",
      )}
    >
      <header className="flex flex-wrap items-start justify-between gap-3 px-5 pt-4">
        <div>
          {tabs}
          <h2
            id="profit-chart-title"
            className={
              tabs ? "sr-only" : "font-heading text-base font-semibold"
            }
          >
            Sales and profit by month
          </h2>
          <p className={cn("text-sm text-muted-foreground", tabs && "mt-2")}>
            {data[0]?.label} to {data[last]?.label}
          </p>
        </div>
        <div className="flex items-center gap-4">
          <ul className="flex items-center gap-4 text-sm">
            {SERIES.map((s) => (
              <li key={s.key} className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className={cn("size-2.5 rounded-[3px]", s.swatch)}
                />
                <span className="text-muted-foreground">{s.label}</span>
              </li>
            ))}
          </ul>
          <div className="flex rounded-lg border p-0.5 print:hidden">
            {(
              [
                ["chart", BarChart3, "chart"],
                ["table", Table2, "table"],
              ] as const
            ).map(([v, Icon, label]) => (
              <button
                key={v}
                type="button"
                onClick={() => setView(v)}
                aria-pressed={view === v}
                title={`Show as ${label}`}
                className={cn(
                  "grid size-7 place-items-center rounded-md text-muted-foreground transition-colors hover:text-foreground",
                  view === v && "bg-muted text-foreground",
                )}
              >
                <Icon aria-hidden="true" className="size-4" />
                <span className="sr-only">Show as {label}</span>
              </button>
            ))}
          </div>
        </div>
      </header>

      {view === "chart" ? (
        <div className="flex flex-1 flex-col px-5 pt-6 pb-4">
          <div className="relative ml-11 min-h-56 flex-1">
            {ticks.map((t) => (
              <div
                key={t}
                aria-hidden="true"
                className={cn(
                  "absolute inset-x-0 h-px",
                  t === 0 ? "bg-foreground/25" : "bg-border/70",
                )}
                style={{ bottom: at(t) }}
              >
                <span className="absolute -top-2 right-full mr-2 text-right text-[11px] leading-4 whitespace-nowrap text-muted-foreground tabular-nums">
                  {short(t)}
                </span>
              </div>
            ))}
            {empty ? (
              <p className="absolute inset-0 grid place-items-center text-sm text-muted-foreground">
                No sales or costs in these months.
              </p>
            ) : null}
            <ul
              aria-label="Sales and profit per month"
              className="absolute inset-0 flex"
              onPointerLeave={() => setHover(null)}
            >
              {data.map((d, i) => {
                const active = hover === i;
                return (
                  <li key={d.label} className="relative min-w-0 flex-1">
                    <button
                      type="button"
                      aria-label={`${d.label}: sales ${money(d.sales)}, profit ${money(d.profit)}`}
                      onPointerEnter={() => setHover(i)}
                      onFocus={() => setHover(i)}
                      onBlur={() => setHover(null)}
                      className={cn(
                        "absolute inset-0 flex cursor-default justify-center gap-0.5 rounded-md px-0.5 outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
                        active && "bg-foreground/[0.04]",
                      )}
                    >
                      {SERIES.map((s) => (
                        <span
                          key={s.key}
                          aria-hidden="true"
                          className="relative w-full max-w-5"
                        >
                          <span
                            className={cn(
                              "absolute inset-x-0",
                              d[s.key] < 0
                                ? "rounded-b-[4px]"
                                : "rounded-t-[4px]",
                              s.swatch,
                              active && "brightness-110",
                            )}
                            style={{
                              bottom: at(Math.min(0, d[s.key])),
                              height: pct(Math.abs(d[s.key])),
                            }}
                          />
                        </span>
                      ))}
                    </button>
                    {active ? (
                      <div
                        role="tooltip"
                        className={cn(
                          "pointer-events-none absolute top-0 z-10 w-max min-w-40 rounded-lg border bg-background px-3 py-2 text-sm shadow-lg",
                          i <= last / 2 ? "left-full" : "right-full",
                        )}
                      >
                        <p className="mb-1 text-xs text-muted-foreground">
                          {d.label}
                        </p>
                        {SERIES.map((s) => (
                          <p key={s.key} className="flex items-center gap-2">
                            <span
                              aria-hidden="true"
                              className={cn("h-0.5 w-3 rounded-full", s.swatch)}
                            />
                            <span className="font-semibold tabular-nums">
                              {money(d[s.key])}
                            </span>
                            <span className="text-muted-foreground">
                              {s.label}
                            </span>
                          </p>
                        ))}
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </div>
          <div aria-hidden="true" className="mt-2 ml-11 flex">
            {data.map((d, i) => (
              <span
                key={d.label}
                className="min-w-0 flex-1 text-center text-[11px] text-muted-foreground"
              >
                {(last - i) % every === 0 ? d.label.split(" ")[0] : ""}
              </span>
            ))}
          </div>
        </div>
      ) : (
        <div className="overflow-x-auto px-5 pt-4 pb-4">
          <table className="w-full text-sm">
            <caption className="sr-only">Sales and profit per month</caption>
            <thead className="text-xs text-muted-foreground">
              <tr className="border-b">
                <th scope="col" className="py-2 text-left font-medium">
                  Month
                </th>
                <th scope="col" className="py-2 text-right font-medium">
                  Sales
                </th>
                <th scope="col" className="py-2 text-right font-medium">
                  Profit
                </th>
              </tr>
            </thead>
            <tbody className="divide-y tabular-nums">
              {data.map((d) => (
                <tr key={d.label}>
                  <th scope="row" className="py-1.5 text-left font-normal">
                    {d.label}
                  </th>
                  <td className="py-1.5 text-right">{money(d.sales)}</td>
                  <td className="py-1.5 text-right">{money(d.profit)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t font-semibold tabular-nums">
              <tr>
                <th scope="row" className="py-2 text-left">
                  Total
                </th>
                <td className="py-2 text-right">{money(total("sales"))}</td>
                <td className="py-2 text-right">{money(total("profit"))}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </section>
  );
}
