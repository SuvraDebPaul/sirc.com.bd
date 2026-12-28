// src/lib/reports/period.ts
// The dates a report covers. Financial years run July to June, as in Bangladesh. Days are
// "YYYY-MM-DD" and both ends are included. Safe for client code.
import { addDays, dhakaToday, formatDay } from "@/lib/quotations/dates";

export const periodKeys = [
  "this-year",
  "last-year",
  "this-month",
  "last-month",
  "custom",
] as const;
export type PeriodKey = (typeof periodKeys)[number];

export type Period = {
  key: PeriodKey;
  from: string;
  to: string;
  /** "1 Jul 2026 to 30 Jun 2027" */
  label: string;
  /** Carries the period to another report. */
  query: Record<string, string | undefined>;
};

export const periodName: Record<Exclude<PeriodKey, "custom">, string> = {
  "this-year": "This financial year",
  "last-year": "Last financial year",
  "this-month": "This month",
  "last-month": "Last month",
};

const iso = (y: number, m: number, d: number) =>
  new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);

const isDay = (s: string | undefined): s is string =>
  Boolean(s && /^20\d\d-\d\d-\d\d$/.test(s)) &&
  !Number.isNaN(Date.parse(`${s}T00:00:00Z`)) &&
  addDays(s as string, 0) === s;

export function readPeriod(
  params: { period?: string; from?: string; to?: string },
  today = dhakaToday(),
): Period {
  const [y, m] = today.split("-").map(Number);
  // July is month 6 counting from 0
  const start = m >= 7 ? y : y - 1;
  const ranges: Record<Exclude<PeriodKey, "custom">, [string, string]> = {
    "this-year": [iso(start, 6, 1), iso(start + 1, 5, 30)],
    "last-year": [iso(start - 1, 6, 1), iso(start, 5, 30)],
    "this-month": [iso(y, m - 1, 1), iso(y, m, 0)],
    "last-month": [iso(y, m - 2, 1), iso(y, m - 1, 0)],
  };
  let key = periodKeys.find((k) => k === params.period) ?? "this-year";
  let range: [string, string] | null = null;
  if (key === "custom") {
    if (isDay(params.from) && isDay(params.to))
      range =
        params.from <= params.to
          ? [params.from, params.to]
          : [params.to, params.from];
    else key = "this-year";
  }
  const [from, to] = range ?? ranges[key === "custom" ? "this-year" : key];
  return {
    key,
    from,
    to,
    label: `${formatDay(from)} to ${formatDay(to)}`,
    query:
      key === "custom"
        ? { period: key, from, to }
        : { period: key === "this-year" ? undefined : key },
  };
}

/**
 * The dates to compare a period with: the same days a year or a month earlier, or for any
 * other dates as many days right before them. A period still running only counts up to today.
 */
export function periodBefore(p: Period, today = dhakaToday()) {
  const to = p.to > today && p.from <= today ? today : p.to;
  const [y, m, d] = to.split("-").map(Number);
  const [fy, fm] = p.from.split("-").map(Number);
  /** Never past the end of a shorter month. */
  const day = (year: number, month: number) => {
    const end = iso(year, month, 0);
    const same = `${end.slice(0, 8)}${String(d).padStart(2, "0")}`;
    return same < end ? same : end;
  };
  if (p.key === "this-year" || p.key === "last-year")
    return {
      from: iso(fy - 1, fm - 1, 1),
      to: day(y - 1, m),
      name: to < p.to ? "the same days last year" : "the year before",
    };
  if (p.key === "this-month")
    return {
      ...sameDaysLastMonth(to),
      name: "the same days last month",
    };
  if (p.key === "last-month")
    return {
      from: iso(fy, fm - 2, 1),
      to: iso(fy, fm - 1, 0),
      name: "the month before",
    };
  const days = Math.round((Date.parse(to) - Date.parse(p.from)) / 86_400_000);
  return {
    from: addDays(p.from, -days - 1),
    to: addDays(p.from, -1),
    name: days ? `the ${days + 1} days before` : "the day before",
  };
}

/** The day a balance sheet is for (never after today), with the usual choices. */
export function readDay(on: string | undefined, today = dhakaToday()) {
  const [y, m] = today.split("-").map(Number);
  return {
    day: isDay(on) && on < today ? on : today,
    today,
    choices: [
      { label: "Today", day: today },
      { label: "End of last month", day: iso(y, m - 1, 0) },
      {
        label: "End of last financial year",
        day: iso(m >= 7 ? y : y - 1, 5, 30),
      },
    ],
  };
}

/** "2026-07" … for every month a range touches. */
export function monthsIn(from: string, to: string) {
  const out: string[] = [];
  let [y, m] = from.split("-").map(Number);
  const last = to.slice(0, 7);
  for (;;) {
    const key = `${y}-${String(m).padStart(2, "0")}`;
    if (key > last) return out;
    out.push(key);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
}

/** The months charted: the period's own, or the 12 up to its end when it's a short one. */
export function chartMonths(p: { from: string; to: string }, today: string) {
  // Months still to come would only be empty columns
  const end = p.to > today && p.from <= today ? today : p.to;
  const own = monthsIn(p.from, end);
  if (own.length >= 3) return own.slice(-24);
  const [y, m] = end.split("-").map(Number);
  return monthsIn(iso(y, m - 12, 1), end);
}

export const monthStart = (month: string) => `${month}-01`;
export const monthEnd = (month: string) => {
  const [y, m] = month.split("-").map(Number);
  return iso(y, m, 0);
};

/** 1 to 23 December → 1 to 23 November; 31 March → all of February. */
export function sameDaysLastMonth(today: string) {
  const [y, m, d] = today.split("-").map(Number);
  const end = iso(y, m - 1, 0);
  const same = `${end.slice(0, 8)}${String(d).padStart(2, "0")}`;
  return { from: iso(y, m - 2, 1), to: same < end ? same : end };
}

const monthYear = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC",
  month: "short",
  year: "numeric",
});
export const monthLabel = (month: string) =>
  monthYear.format(new Date(`${month}-01T00:00:00Z`));
