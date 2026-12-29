// src/app/(dashboard)/admin/vat/export/route.ts
// A month's VAT as a CSV file that opens in Excel, for the accountant. Admins only.
import { readMonth, vatMonth } from "@/lib/admin/accounts/vat";
import { requireAdmin } from "@/lib/auth/session";
import { type Cell, toCsv } from "@/lib/reports/figures";
import { monthLabel } from "@/lib/reports/period";
import { LARGE_SALE } from "@/lib/vat/forms";

export async function GET(request: Request) {
  await requireAdmin();
  const month = readMonth(
    new URL(request.url).searchParams.get("month") ?? undefined,
  );
  const m = await vatMonth(month);
  const good = m.rows.filter((r) => !r.cancelled);
  const rows: Cell[][] = [
    ["VAT", monthLabel(month)],
    ["VAT on sales, after credit notes", m.vat],
    ["VAT on purchases", m.boughtVat],
    ["Return due", m.due],
    ["VAT and AIT customers kept back", m.kept],
    ["VAT and AIT paid to the government", m.taxPaid],
    [],
    ["Rate %", "Sales without VAT", "VAT"],
    ...m.rates.map((r): Cell[] => [r.rate, r.value, r.vat]),
    [],
    [
      "Form",
      "Number",
      "Date",
      "Time",
      "Our document",
      "Buyer",
      "Buyer BIN",
      "Value",
      "VAT",
      "With VAT",
      "Status",
    ],
    ...m.rows.map((r): Cell[] => {
      const sign = r.cancelled ? 0 : r.kind === "INVOICE" ? 1 : -1;
      return [
        r.kind === "INVOICE" ? "Mushak 6.3" : "Mushak 6.7",
        r.number,
        r.day,
        r.time,
        r.source?.number ?? null,
        r.buyer,
        r.bin,
        sign * r.value || 0,
        sign * r.vat || 0,
        sign * (r.value + r.vat) || 0,
        r.cancelled ? "Cancelled" : "Issued",
      ];
    }),
    [],
    ["Sales above 2 lakh taka (Mushak 6.10)"],
    ["Number", "Date", "Buyer", "Buyer BIN", "With VAT"],
    ...good
      .filter((r) => r.kind === "INVOICE" && r.value + r.vat > LARGE_SALE)
      .map((r): Cell[] => [r.number, r.day, r.buyer, r.bin, r.value + r.vat]),
    [],
    [
      "Purchase",
      "Supplier's bill",
      "Date",
      "Supplier",
      "Supplier BIN",
      "Value",
      "VAT",
    ],
    ...m.bought.map((b): Cell[] => [
      b.number,
      b.bill,
      b.day,
      b.supplier,
      b.bin,
      b.value,
      b.vat,
    ]),
    [],
    ["Without a VAT form", "Date", "Customer", "Total"],
    ...m.missing.map((d): Cell[] => [d.number, d.day, d.party, d.total]),
  ];
  return new Response(toCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="vat-${month}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
