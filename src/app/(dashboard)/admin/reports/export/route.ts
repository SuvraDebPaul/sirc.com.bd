// src/app/(dashboard)/admin/reports/export/route.ts
// A report as a CSV file that opens in Excel, with every row (the pages show the first few).
// Amounts are plain numbers in taka so they can be added up. Admins only.
import { accountStatement, balanceSheetAt } from "@/lib/admin/accounts/money";
import {
  otherCostsBetween,
  payables,
  receivables,
  salesBetween,
} from "@/lib/admin/accounts/reports";
import { requireAdmin } from "@/lib/auth/session";
import {
  type Cell,
  daysLate,
  groupItems,
  groupSales,
  profitOf,
  toCsv,
} from "@/lib/reports/figures";
import { monthLabel, readDay, readPeriod } from "@/lib/reports/period";

export async function GET(request: Request) {
  await requireAdmin();
  const sp = new URL(request.url).searchParams;
  const get = (k: string) => sp.get(k) ?? undefined;
  const { from, to, label } = readPeriod({
    period: get("period"),
    from: get("from"),
    to: get("to"),
  });
  const dated = `${from}-to-${to}`;
  let rows: Cell[][];
  let name: string;

  switch (get("report")) {
    case "sales": {
      const sales = await salesBetween(from, to);
      const groups = (first: string, list: ReturnType<typeof groupSales>) => [
        [],
        [first, "Invoices", "Sales", "VAT", "AIT", "Invoiced"],
        ...list.map((g): Cell[] => [
          g.label,
          g.invoices,
          g.revenue,
          g.vat,
          g.ait,
          g.total,
        ]),
      ];
      rows = [
        ["Sales", label],
        [],
        [
          "Invoice or credit note",
          "Date",
          "Customer",
          "Salesperson",
          "Sales",
          "VAT",
          "AIT",
          "Invoiced",
        ],
        ...sales.map((s): Cell[] => [
          s.number,
          s.day,
          s.customer,
          s.salesperson,
          s.revenue,
          s.vat,
          s.ait,
          s.total,
        ]),
        ...groups(
          "Month",
          groupSales(sales, (s) => ({
            key: s.day.slice(0, 7),
            label: monthLabel(s.day.slice(0, 7)),
          })).sort((a, b) => a.key.localeCompare(b.key)),
        ),
        ...groups(
          "Customer",
          groupSales(sales, (s) => ({ key: s.customerId, label: s.customer })),
        ),
        ...groups(
          "Salesperson",
          groupSales(sales, (s) => ({
            key: s.salesperson,
            label: s.salesperson,
          })),
        ),
        [],
        ["Item", "Units", "Sales", "Cost", "Units with no known cost"],
        ...groupItems(sales).map((i): Cell[] => [
          i.name,
          i.units,
          i.revenue,
          i.cost,
          i.unknown,
        ]),
      ];
      name = `sales-${dated}`;
      break;
    }
    case "profit": {
      const [sales, others] = await Promise.all([
        salesBetween(from, to),
        otherCostsBetween(from, to),
      ]);
      const p = profitOf(sales, others, from, to);
      rows = [
        ["Profit", label],
        [],
        ["Sales", p.revenue],
        ["What the goods cost", -p.goods],
        ["Profit on goods", p.gross],
        ...p.deals.map((c): Cell[] => [
          `${c.label} (on sales orders)`,
          -c.amount,
        ]),
        ...p.running.map((c): Cell[] => [c.label, -c.amount]),
        ["Bank charges", -p.bank],
        ["Exchange difference on supplier refunds", -p.exchange],
        ["Stock damaged, lost, used or sent back", -p.stock],
        ["Other income", p.income],
        [p.net < 0 ? "Loss" : "Profit", p.net],
        [],
        [
          "Invoice or credit note",
          "Date",
          "Customer",
          "Sales",
          "Goods cost",
          "Profit",
          "Units with no known cost",
        ],
        ...sales.map((s): Cell[] => [
          s.number,
          s.day,
          s.customer,
          s.revenue,
          s.cost,
          s.revenue - s.cost,
          s.lines.reduce((n, l) => n + l.unknown, 0),
        ]),
      ];
      name = `profit-${dated}`;
      break;
    }
    case "balance": {
      const b = await balanceSheetAt(readDay(get("on")).day);
      const lines = (list: typeof b.have) =>
        list.map((l): Cell[] => [l.label, l.amount]);
      rows = [
        ["Balance sheet", b.day],
        [],
        ["What the business has"],
        ...lines(b.have),
        ["Total", b.haveTotal],
        [],
        ["What it owes"],
        ...lines(b.owe),
        ["Total", b.oweTotal],
        [],
        ["Yours", b.worth],
        [],
        ["How your share came about", b.start && `Since ${b.start}`],
        ["At the start", b.startWorth],
        ["Money you put in", b.ownerIn],
        ["Money you took out", -b.ownerOut],
        [b.profit < 0 ? "Loss" : "Profit", b.profit],
        ["Stock counted in, corrected or returned", b.counted],
        ["Stock and cost differences", b.difference],
        [],
        ["Account", "Balance"],
        ...b.accounts.map((a): Cell[] => [a.name, a.balance]),
        ...(b.unplaced ? [["No account chosen", b.unplaced.net]] : []),
      ];
      name = `balance-sheet-${b.day}`;
      break;
    }
    case "account": {
      const s = await accountStatement(get("account") ?? "", from, to);
      if (!s) return new Response("Not found", { status: 404 });
      rows = [
        [s.name, `${s.from} to ${s.to}`],
        [],
        ["Date", "What", "Details", "In", "Out", "Balance"],
        [s.from, "At the start", null, null, null, s.opening],
        ...s.rows.map((r): Cell[] => [
          r.day,
          r.label,
          r.detail,
          r.amount > 0 ? r.amount : null,
          r.amount < 0 ? -r.amount : null,
          r.balance,
        ]),
        [s.to, "At the end", null, s.in, s.out, s.closing],
      ];
      name = `account-${dated}`;
      break;
    }
    case "receivables": {
      const d = await receivables();
      rows = [
        ["Customers owe", d.today],
        [],
        ["Invoice", "Date", "Due", "Days late", "Customer", "Phone", "Balance"],
        ...d.items.map((i): Cell[] => [
          i.number,
          i.day,
          i.due,
          daysLate(i.due, d.today),
          i.party,
          i.phone,
          i.balance,
        ]),
        [],
        ["Customer", "Owes", "Advance held"],
        ...d.rows.map((r): Cell[] => [r.party, r.total, r.advance]),
      ];
      name = `customers-owe-${d.today}`;
      break;
    }
    case "payables": {
      const d = await payables();
      rows = [
        ["Bills to pay", d.today],
        [],
        [
          "Purchase",
          "Bill",
          "Date",
          "Due",
          "Days late",
          "Supplier",
          "To pay (taka)",
          "Currency",
          "To pay in that currency",
        ],
        ...d.items.map((i): Cell[] => [
          i.number,
          i.bill,
          i.day,
          i.due,
          daysLate(i.due, d.today),
          i.party,
          i.balance,
          i.currency,
          i.foreign,
        ]),
        [],
        ["Supplier", "You owe", "Advance paid"],
        ...d.rows.map((r): Cell[] => [r.party, r.total, r.advance]),
      ];
      name = `bills-to-pay-${d.today}`;
      break;
    }
    default:
      return new Response("Not found", { status: 404 });
  }

  return new Response(toCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
