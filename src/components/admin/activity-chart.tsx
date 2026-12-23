// src/components/admin/activity-chart.tsx
// Overview chart: orders and quote requests per day (grouped columns), with a hover and
// keyboard tooltip and a table view. Colours are categorical slots 1 and 2 of the
// validated chart palette (blue = orders, orange = quote requests), checked for
// colour-blind separation; orange is below 3:1 on white, so the table view is always one
// click away and every column carries its values in its accessible name.
"use client";

import { BarChart3, Table2 } from "lucide-react";
import { type ReactNode, useState } from "react";
import { cn } from "@/lib/utils";
import { panel } from "./styles";

export type ActivityDay = { day: string; orders: number; leads: number };

const SERIES = [
  { key: "orders", label: "Orders", swatch: "bg-(--series-1)" },
  { key: "leads", label: "Leads", swatch: "bg-(--series-2)" },
] as const;

// The day strings are calendar dates already in Bangladesh time, so format them as UTC
const short = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC",
  day: "numeric",
  month: "short",
});
const long = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC",
  weekday: "short",
  day: "numeric",
  month: "short",
});
const asDate = (day: string) => new Date(`${day}T00:00:00Z`);

/** Clean axis steps (1, 2, 5 × 10ⁿ, never below 1) and the top of the scale. */
function scale(max: number) {
  const rough = Math.max(max, 1) / 4;
  const pow = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(
    1,
    [1, 2, 5, 10].map((m) => m * pow).find((s) => s >= rough) ?? 1,
  );
  const top = Math.max(step, Math.ceil(max / step) * step);
  const ticks: number[] = [];
  for (let t = 0; t <= top; t += step) ticks.push(t);
  return { top, ticks };
}

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

export function ActivityChart({
  data,
  tabs,
}: {
  data: ActivityDay[];
  /** Shown in place of the title, when the card switches between charts. */
  tabs?: ReactNode;
}) {
  const [view, setView] = useState<"chart" | "table">("chart");
  const [hover, setHover] = useState<number | null>(null);
  const totals = {
    orders: data.reduce((n, d) => n + d.orders, 0),
    leads: data.reduce((n, d) => n + d.leads, 0),
  };
  const { top, ticks } = scale(
    Math.max(0, ...data.flatMap((d) => [d.orders, d.leads])),
  );
  const pct = (n: number) => `${(n / top) * 100}%`;
  const last = data.length - 1;

  return (
    <section
      aria-labelledby="activity-title"
      className={cn(
        panel,
        "flex h-full flex-col [--series-1:#257de0] [--series-2:#f47230] dark:[--series-1:#338ced] dark:[--series-2:#e76624]",
      )}
    >
      <header className="flex flex-wrap items-start justify-between gap-3 px-5 pt-4">
        <div>
          {tabs}
          <h2
            id="activity-title"
            className={
              tabs ? "sr-only" : "font-heading text-base font-semibold"
            }
          >
            Orders and leads
          </h2>
          <p className={cn("text-sm text-muted-foreground", tabs && "mt-2")}>
            Received per day, last {data.length} days
          </p>
        </div>
        <div className="flex items-center gap-4">
          {/* Legend: the swatch carries the colour, the text stays in text ink */}
          <ul className="flex items-center gap-4 text-sm">
            {SERIES.map((s) => (
              <li key={s.key} className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className={cn("size-2.5 rounded-[3px]", s.swatch)}
                />
                <span className="text-muted-foreground">{s.label}</span>
                <span className="font-semibold text-foreground">
                  {totals[s.key]}
                </span>
              </li>
            ))}
          </ul>
          <div className="flex rounded-lg border p-0.5">
            {(
              [
                ["chart", BarChart3, "Chart"],
                ["table", Table2, "Table"],
              ] as const
            ).map(([v, Icon, label]) => (
              <button
                key={v}
                type="button"
                onClick={() => setView(v)}
                aria-pressed={view === v}
                title={`Show as ${label.toLowerCase()}`}
                className={cn(
                  "grid size-7 place-items-center rounded-md text-muted-foreground transition-colors hover:text-foreground",
                  view === v && "bg-muted text-foreground",
                )}
              >
                <Icon aria-hidden="true" className="size-4" />
                <span className="sr-only">Show as {label.toLowerCase()}</span>
              </button>
            ))}
          </div>
        </div>
      </header>

      {view === "chart" ? (
        <div className="flex flex-1 flex-col px-5 pt-6 pb-4">
          <div className="relative ml-7 min-h-56 flex-1">
            {/* Gridlines and y-axis ticks (hairline, recessive) */}
            {ticks.map((t) => (
              <div
                key={t}
                aria-hidden="true"
                className={cn(
                  "absolute inset-x-0 h-px",
                  t === 0 ? "bg-foreground/20" : "bg-border/70",
                )}
                style={{ bottom: pct(t) }}
              >
                <span className="absolute -top-2 -left-7 w-5 text-right text-[11px] leading-4 text-muted-foreground tabular-nums">
                  {t}
                </span>
              </div>
            ))}

            {totals.orders + totals.leads === 0 ? (
              <p className="absolute inset-0 grid place-items-center text-sm text-muted-foreground">
                No orders or leads in the last {data.length} days.
              </p>
            ) : null}
            <ul
              aria-label="Orders and leads per day"
              className="absolute inset-0 flex"
              onPointerLeave={() => setHover(null)}
            >
              {data.map((d, i) => {
                const date = long.format(asDate(d.day));
                const active = hover === i;
                return (
                  <li key={d.day} className="relative flex-1">
                    {/* The whole day is the hit target (not just the bars); focusable so
                        keyboard users get the same tooltip as the pointer */}
                    <button
                      type="button"
                      aria-label={`${date}: ${plural(d.orders, "order", "orders")}, ${plural(d.leads, "lead", "leads")}`}
                      onPointerEnter={() => setHover(i)}
                      onFocus={() => setHover(i)}
                      onBlur={() => setHover(null)}
                      className="absolute inset-0 flex cursor-default items-end justify-center gap-0.5 rounded-t-md outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
                    >
                      {/* hover wash over the whole day: the hit target is the column, not the bar */}
                      <span
                        aria-hidden="true"
                        className={cn(
                          "absolute inset-0 rounded-t-md bg-foreground/[0.04] opacity-0 transition-opacity",
                          active && "opacity-100",
                        )}
                      />
                      {SERIES.map((s) => (
                        <span
                          key={s.key}
                          aria-hidden="true"
                          className={cn(
                            "relative w-full max-w-3 rounded-t-[4px] transition-[height,filter] duration-500",
                            s.swatch,
                            active && "brightness-110",
                          )}
                          style={{ height: pct(d[s.key]) }}
                        />
                      ))}
                    </button>

                    {active ? (
                      <div
                        role="tooltip"
                        className={cn(
                          "pointer-events-none absolute z-10 mb-2 w-max min-w-36 rounded-lg border bg-background px-3 py-2 text-sm shadow-lg",
                          i < 2
                            ? "left-0"
                            : i > last - 2
                              ? "right-0"
                              : "left-1/2 -translate-x-1/2",
                        )}
                        // floats just above the taller of the two bars
                        style={{ bottom: pct(Math.max(d.orders, d.leads)) }}
                      >
                        <p className="mb-1 text-xs text-muted-foreground">
                          {i === last ? `Today, ${date}` : date}
                        </p>
                        {SERIES.map((s) => (
                          <p key={s.key} className="flex items-center gap-2">
                            <span
                              aria-hidden="true"
                              className={cn("h-0.5 w-3 rounded-full", s.swatch)}
                            />
                            <span className="font-semibold tabular-nums">
                              {d[s.key]}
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

          {/* X axis: every other day, always including today */}
          <div aria-hidden="true" className="mt-2 ml-7 flex">
            {data.map((d, i) => (
              <span
                key={d.day}
                className="flex-1 text-center text-[11px] whitespace-nowrap text-muted-foreground tabular-nums"
              >
                {(last - i) % 2 === 0
                  ? i === last
                    ? "Today"
                    : short.format(asDate(d.day))
                  : ""}
              </span>
            ))}
          </div>
        </div>
      ) : (
        <div className="relative min-h-60 flex-1">
          <div className="absolute inset-0 overflow-y-auto px-5 pt-4 pb-4">
            <table className="w-full text-sm">
              <caption className="sr-only">Orders and leads per day</caption>
              <thead className="sticky top-0 bg-background text-xs text-muted-foreground">
                <tr className="border-b">
                  <th scope="col" className="py-2 text-left font-medium">
                    Day
                  </th>
                  <th scope="col" className="py-2 text-right font-medium">
                    Orders
                  </th>
                  <th scope="col" className="py-2 text-right font-medium">
                    Leads
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y tabular-nums">
                {[...data].reverse().map((d, i) => (
                  <tr key={d.day}>
                    <th scope="row" className="py-1.5 text-left font-normal">
                      {i === 0 ? "Today" : long.format(asDate(d.day))}
                    </th>
                    <td className="py-1.5 text-right">{d.orders}</td>
                    <td className="py-1.5 text-right">{d.leads}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t font-semibold tabular-nums">
                <tr>
                  <th scope="row" className="py-2 text-left">
                    Total
                  </th>
                  <td className="py-2 text-right">{totals.orders}</td>
                  <td className="py-2 text-right">{totals.leads}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
