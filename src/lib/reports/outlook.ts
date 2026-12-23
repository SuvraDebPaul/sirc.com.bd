// src/lib/reports/outlook.ts
// Looking ahead and back for the overview: money expected in the next 30 days, how
// quotations end, and how a month is going against its target. Plain sums, no database.
import { addDays } from "@/lib/quotations/dates";
import type { OpenItem } from "./figures";
import { monthEnd } from "./period";

type Owed = Pick<OpenItem, "partyId" | "due" | "balance">;

export type OutlookRow = {
  from: string;
  to: string;
  in: number;
  out: number;
  /** In the accounts at the end of these days; null without opening balances. */
  left: number | null;
};

/** First and last day of each stretch, counted from today: 30 days in all. */
const WEEKS = [
  [0, 6],
  [7, 13],
  [14, 20],
  [21, 29],
] as const;

/**
 * What falls due in the next 30 days, both ways. Late bills are taken off the balance at
 * once, but late customer money isn't added: nobody knows when it comes.
 */
export function moneyExpected(
  owed: Owed[],
  /** Customers' payments not used for an invoice yet: that money is here already. */
  advances: { partyId: string; advance: number }[],
  bills: Owed[],
  inAccounts: number | null,
  today: string,
) {
  const held = new Map(advances.map((a) => [a.partyId, a.advance]));
  const coming = owed
    .toSorted((a, b) => (a.due ?? "9999").localeCompare(b.due ?? "9999"))
    .map((i) => {
      const used = Math.min(i.balance, Math.max(0, held.get(i.partyId) ?? 0));
      held.set(i.partyId, (held.get(i.partyId) ?? 0) - used);
      return { ...i, balance: i.balance - used };
    });
  const sum = (items: Owed[], test: (due: string | null) => boolean) =>
    items.reduce((n, i) => n + (test(i.due) ? i.balance : 0), 0);
  const isLate = (due: string | null) => due !== null && due < today;
  const late = { in: sum(coming, isLate), out: sum(bills, isLate) };
  let left = inAccounts === null ? null : inAccounts - late.out;
  const rows = WEEKS.map(([a, b]): OutlookRow => {
    const from = addDays(today, a);
    const to = addDays(today, b);
    const due = (d: string | null) => d !== null && d >= from && d <= to;
    const row = { from, to, in: sum(coming, due), out: sum(bills, due) };
    if (left !== null) left += row.in - row.out;
    return { ...row, left };
  });
  return {
    late,
    rows,
    /** Bills with no due date: in none of the rows. */
    undated: sum(bills, (d) => d === null),
    inAccounts,
  };
}

export type QuotationResult = {
  status: "SENT" | "ACCEPTED" | "INVOICED" | "DECLINED";
  total: number;
  sentAt: Date;
  answeredAt: Date | null;
  validUntil: string;
};

/** Won, lost, never answered, or still waiting; and how long an answer takes. */
export function quotationResults(rows: QuotationResult[], today: string) {
  const none = () => ({ count: 0, value: 0 });
  const r = { won: none(), lost: none(), silent: none(), waiting: none() };
  const days: number[] = [];
  for (const q of rows) {
    const end =
      q.status === "DECLINED"
        ? r.lost
        : q.status !== "SENT"
          ? r.won
          : q.validUntil < today
            ? r.silent
            : r.waiting;
    end.count += 1;
    end.value += q.total;
    if (q.answeredAt && q.status !== "SENT")
      days.push(
        Math.max(0, (q.answeredAt.getTime() - q.sentAt.getTime()) / 86_400_000),
      );
  }
  const answered = r.won.count + r.lost.count;
  return {
    ...r,
    total: rows.length,
    answered,
    /** Of the quotations that got an answer; null when none did. */
    rate: answered ? (r.won.count / answered) * 100 : null,
    days: days.length ? days.reduce((n, d) => n + d, 0) / days.length : null,
  };
}

/** How far a month's sales are towards the target, and where they'd be at an even pace. */
export function targetProgress(sales: number, target: number, today: string) {
  const last = Number(monthEnd(today.slice(0, 7)).slice(8));
  const day = Number(today.slice(8));
  return {
    share: (sales / target) * 100,
    pace: (day / last) * 100,
    left: Math.max(0, target - sales),
    /** Today counts: there is still time to sell. */
    daysLeft: last - day + 1,
  };
}
