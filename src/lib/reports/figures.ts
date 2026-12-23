// src/lib/reports/figures.ts
// Report maths with no database access: what sold units cost, profit, and how late money is.
// Whole taka throughout.
import { addDays } from "@/lib/quotations/dates";

/* ---------------------------------------------------- what an invoice cost */

export type OrderCostLine = {
  productId: string | null;
  name: string;
  quantity: number;
  /** For the whole line, as on the sales order's profit panel. */
  cost: number;
  /** Units of it with no known cost. */
  unknown: number;
};

export type InvoiceLine = {
  productId: string | null;
  name: string;
  quantity: number;
  lineTotal: number;
  /** Units a credit note took off it, free to be invoiced again. */
  undone?: number;
};

export type LineCost = { cost: number; unknown: number };

const sameName = (a: string, b: string) =>
  a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Costs invoices line by line. Lines of an invoice for a sales order take the cost of the
 * matching order lines, each unit once (an order can be invoiced in parts, so give all its
 * invoices, oldest first). Anything else costs the product's stock average.
 */
export function costInvoices(
  invoices: { id: string; orderId: string | null; lines: InvoiceLine[] }[],
  orders: Map<string, OrderCostLine[]>,
  stock: Map<string, number>,
) {
  const left = new Map<string, (OrderCostLine & { left: number })[]>();
  for (const [id, lines] of orders)
    left.set(
      id,
      lines.map((l) => ({ ...l, left: l.quantity })),
    );
  const out = new Map<string, LineCost[]>();
  for (const inv of invoices) {
    const pool = (inv.orderId && left.get(inv.orderId)) || [];
    out.set(
      inv.id,
      inv.lines.map((l) => {
        let units = l.quantity;
        let cost = 0;
        let unknown = 0;
        const taken: { from: { left: number }; units: number }[] = [];
        for (const o of pool) {
          if (!units) break;
          const match =
            l.productId && o.productId
              ? l.productId === o.productId
              : sameName(l.name, o.name);
          if (!match || !o.left || !o.quantity) continue;
          const n = Math.min(units, o.left);
          cost += (n * o.cost) / o.quantity;
          unknown += (n * o.unknown) / o.quantity;
          o.left -= n;
          units -= n;
          taken.push({ from: o, units: n });
        }
        let undone = l.undone ?? 0;
        for (const t of taken) {
          const n = Math.min(undone, t.units);
          t.from.left += n;
          undone -= n;
        }
        const average = l.productId ? stock.get(l.productId) : undefined;
        if (units && average !== undefined) cost += units * average;
        else unknown += units;
        return { cost: Math.round(cost), unknown: Math.ceil(unknown - 1e-9) };
      }),
    );
  }
  return out;
}

/* ------------------------------------------------------------------ sales */

/** An invoice, or a customer credit note as a sale below zero. */
export type Sale = {
  id: string;
  number: string;
  /** Invoice or credit note date. */
  day: string;
  /** A credit note: the invoice it's against. */
  creditOf: string | null;
  /** A credit note: what the goods put back on the shelf had cost. */
  backCost: number;
  /** The sales order it bills, if any. */
  orderId: string | null;
  customerId: string;
  customer: string;
  salesperson: string;
  /** Without VAT and AIT. */
  revenue: number;
  vat: number;
  ait: number;
  total: number;
  cost: number;
  lines: (InvoiceLine &
    LineCost & {
      /** After its share of the invoice's discount. */
      net: number;
    })[];
};

/** Costs that aren't part of the goods, and income that isn't a sale. */
export type OtherCost = {
  day: string;
  kind: "DEAL" | "RUNNING" | "BANK" | "EXCHANGE" | "STOCK" | "INCOME";
  label: string;
  amount: number;
};

const within = <T extends { day: string }>(
  rows: T[],
  from: string,
  to: string,
) => rows.filter((r) => r.day >= from && r.day <= to);
const sum = <T>(rows: T[], of: (r: T) => number) =>
  rows.reduce((n, r) => n + of(r), 0);

export const marginOf = (profit: number, sales: number) =>
  sales > 0 ? (profit / sales) * 100 : null;

export function profitOf(
  sales: Sale[],
  others: OtherCost[],
  from: string,
  to: string,
) {
  const sold = within(sales, from, to);
  const credits = sold.filter((s) => s.creditOf);
  const costs = within(others, from, to);
  const revenue = sum(sold, (s) => s.revenue);
  const goods = sum(sold, (s) => s.cost);
  const byLabel = (kind: OtherCost["kind"]) => {
    const m = new Map<string, number>();
    for (const c of costs)
      if (c.kind === kind) m.set(c.label, (m.get(c.label) ?? 0) + c.amount);
    return [...m]
      .map(([label, amount]) => ({ label, amount }))
      .sort((a, b) => b.amount - a.amount);
  };
  const deals = byLabel("DEAL");
  const running = byLabel("RUNNING");
  const bank = sum(byLabel("BANK"), (c) => c.amount);
  /** Money lost (or, below zero, gained) on the rate when a supplier paid back. */
  const exchange = sum(byLabel("EXCHANGE"), (c) => c.amount);
  const stock = sum(byLabel("STOCK"), (c) => c.amount);
  const income = sum(byLabel("INCOME"), (c) => c.amount);
  const gross = revenue - goods;
  return {
    /** After credit notes. */
    revenue,
    /** Taken off by credit notes, and what the goods on them had cost. */
    credited: -sum(credits, (s) => s.revenue),
    creditedGoods: -sum(credits, (s) => s.cost),
    goods,
    gross,
    deals,
    running,
    bank,
    exchange,
    stock,
    income,
    net:
      gross + sum(costs, (c) => (c.kind === "INCOME" ? c.amount : -c.amount)),
  };
}

/** Totals per customer, salesperson or month, biggest first. */
export function groupSales(
  sales: Sale[],
  keyOf: (s: Sale) => { key: string; label: string },
) {
  const m = new Map<
    string,
    {
      key: string;
      label: string;
      invoices: number;
      revenue: number;
      vat: number;
      ait: number;
      total: number;
      cost: number;
    }
  >();
  for (const s of sales) {
    const { key, label } = keyOf(s);
    const g = m.get(key) ?? {
      key,
      label,
      invoices: 0,
      revenue: 0,
      vat: 0,
      ait: 0,
      total: 0,
      cost: 0,
    };
    if (!s.creditOf) g.invoices += 1;
    g.revenue += s.revenue;
    g.vat += s.vat;
    g.ait += s.ait;
    g.total += s.total;
    g.cost += s.cost;
    m.set(key, g);
  }
  return [...m.values()].sort((a, b) => b.revenue - a.revenue);
}

/** Totals per item sold: catalogue products by product, anything typed in by its name. */
export function groupItems(sales: Sale[]) {
  const m = new Map<
    string,
    {
      key: string;
      productId: string | null;
      name: string;
      units: number;
      revenue: number;
      cost: number;
      unknown: number;
    }
  >();
  for (const s of sales)
    for (const l of s.lines) {
      const key = l.productId ?? `name:${l.name.trim().toLowerCase()}`;
      const g = m.get(key) ?? {
        key,
        productId: l.productId,
        name: l.name,
        units: 0,
        revenue: 0,
        cost: 0,
        unknown: 0,
      };
      g.units += l.quantity;
      g.revenue += l.net;
      g.cost += l.cost;
      g.unknown += l.unknown;
      m.set(key, g);
    }
  return [...m.values()].sort((a, b) => b.revenue - a.revenue);
}

/* ------------------------------------------------------- how late money is */

export const ageBands = [
  "Not due",
  "1–30",
  "31–60",
  "61–90",
  "Over 90",
] as const;

/** Days past the due date; 0 when not late, or when there's no date to be late for. */
export const daysLate = (due: string | null, today: string) =>
  due && due < today
    ? Math.round((Date.parse(today) - Date.parse(due)) / 86_400_000)
    : 0;

export const bandOf = (late: number) =>
  late <= 0 ? 0 : late <= 30 ? 1 : late <= 60 ? 2 : late <= 90 ? 3 : 4;

export type OpenItem = {
  id: string;
  number: string;
  partyId: string;
  party: string;
  day: string;
  due: string | null;
  /** Still to pay, in taka. */
  balance: number;
};

/** Open invoices or bills per customer or supplier, with any advance already held. */
export function ageing(
  items: OpenItem[],
  advances: { partyId: string; party: string; amount: number }[],
  today: string,
) {
  const m = new Map<
    string,
    {
      partyId: string;
      party: string;
      bands: number[];
      total: number;
      advance: number;
    }
  >();
  const row = (partyId: string, party: string) => {
    const had = m.get(partyId);
    if (had) return had;
    const fresh = {
      partyId,
      party,
      bands: ageBands.map(() => 0),
      total: 0,
      advance: 0,
    };
    m.set(partyId, fresh);
    return fresh;
  };
  for (const i of items) {
    const r = row(i.partyId, i.party);
    r.bands[bandOf(daysLate(i.due, today))] += i.balance;
    r.total += i.balance;
  }
  for (const a of advances)
    if (a.amount) row(a.partyId, a.party).advance += a.amount;
  const rows = [...m.values()].sort(
    (a, b) => b.total - a.total || b.advance - a.advance,
  );
  return {
    rows,
    bands: ageBands.map((_, n) => sum(rows, (r) => r.bands[n])),
    total: sum(rows, (r) => r.total),
    advance: sum(rows, (r) => r.advance),
    late: sum(rows, (r) => r.total - r.bands[0]),
    /** Falls due within a week, not late yet. */
    soon: sum(
      items.filter(
        (i) => i.due && i.due >= today && i.due <= addDays(today, 7),
      ),
      (i) => i.balance,
    ),
  };
}

/* -------------------------------------------------------------------- CSV */

export type Cell = string | number | null;

/**
 * CSV for Excel: with a byte-order mark so ৳ and Bangla names survive, and with text that
 * Excel would run as a formula defused.
 */
export const toCsv = (rows: Cell[][]) =>
  `\uFEFF${rows
    .map((r) =>
      r
        .map((c) => {
          if (c === null) return "";
          if (typeof c === "number") return String(c);
          const safe = /^[=+\-@\t\r]/.test(c) ? `'${c}` : c;
          return `"${safe.replace(/"/g, '""')}"`;
        })
        .join(","),
    )
    .join("\r\n")}\r\n`;
