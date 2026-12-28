// src/components/admin/day-groups.tsx
// A list's lines under the time they came in: today, yesterday, last 7 days, then by month.
import type { ReactNode } from "react";
import { addDays } from "@/lib/quotations/dates";
import { LineGroup } from "./list-line";

const monthName = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC",
  month: "long",
  year: "numeric",
});

/** The heading a day falls under. */
function period(day: string, today: string) {
  if (day > today) return "Dated ahead";
  if (day === today) return "Today";
  if (day === addDays(today, -1)) return "Yesterday";
  if (day > addDays(today, -7)) return "Last 7 days";
  const month = monthName.format(new Date(`${day}T00:00:00Z`));
  return day.slice(0, 7) === today.slice(0, 7) ? `Earlier in ${month}` : month;
}

/** Keeps the order of the rows, which come newest first. */
export function DayGroups<T>({
  rows,
  day,
  today,
  children,
}: {
  rows: T[];
  /** A row's Bangladesh day, "YYYY-MM-DD". */
  day: (row: T) => string;
  today: string;
  /** Draws one row, as a ListLine. */
  children: (row: T) => ReactNode;
}) {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const key = period(day(row), today);
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  return (
    <div className="@container border-t border-border/60">
      {[...groups].map(([title, list]) => (
        <LineGroup key={title} title={title}>
          {list.map(children)}
        </LineGroup>
      ))}
    </div>
  );
}
