// src/components/admin/overview/overview-charts.tsx
// The overview's chart card: sales and profit by month, or orders and leads by day.
"use client";

import { useState } from "react";
import {
  ProfitChart,
  type ProfitMonth,
} from "@/components/admin/accounts/profit-chart";
import { cn } from "@/lib/utils";
import { ActivityChart, type ActivityDay } from "./activity-chart";

export function OverviewCharts({
  months,
  days,
}: {
  months: ProfitMonth[];
  days: ActivityDay[];
}) {
  const [show, setShow] = useState<"sales" | "activity">("sales");
  const tabs = (
    <div className="-ml-1 flex gap-1">
      {(
        [
          ["sales", "Sales and profit"],
          ["activity", "Orders and leads"],
        ] as const
      ).map(([key, label]) => (
        <button
          key={key}
          type="button"
          aria-pressed={show === key}
          onClick={() => setShow(key)}
          className={cn(
            "rounded-lg px-2.5 py-1 font-heading text-sm font-semibold text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-4 focus-visible:ring-primary/15",
            show === key && "bg-muted text-foreground",
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
  return show === "sales" ? (
    <ProfitChart data={months} tabs={tabs} />
  ) : (
    <ActivityChart data={days} tabs={tabs} />
  );
}
