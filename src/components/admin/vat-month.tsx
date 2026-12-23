// src/components/admin/vat-month.tsx
// One month on the VAT page: the figures, sales without a form, forms issued and purchases.
import { ReceiptText } from "lucide-react";
import Link from "next/link";
import type { vatMonth } from "@/lib/admin/vat";
import { formatDay } from "@/lib/quotations/dates";
import { monthLabel } from "@/lib/reports/period";
import { LARGE_SALE } from "@/lib/vat/forms";
import { Figures, Heading, money, Notice, totalRow } from "./report-parts";
import { EmptyState, Pill, TableFrame } from "./ui";

export function VatMonth({ m }: { m: Awaited<ReturnType<typeof vatMonth>> }) {
  const net = m.vat - m.boughtVat;
  const incomplete = m.bought.filter((b) => !b.bill || !b.bin).length;
  return (
    <div className="space-y-6">
      <Figures
        label={`VAT in ${monthLabel(m.month)}`}
        items={[
          {
            label: "VAT on sales",
            value: money(m.vat),
            note: m.credits.vat
              ? `${money(m.sales.vat)} less ${money(m.credits.vat)} on credit notes`
              : `On sales of ${money(m.sales.value)}`,
          },
          {
            label: "VAT on purchases",
            value: money(m.boughtVat),
            note: "Claim only what your accountant agrees",
          },
          {
            label: net < 0 ? "Purchases above sales" : "Left to pay",
            value: money(Math.abs(net)),
            note: "If all purchase VAT can be claimed",
          },
          {
            label: "Return due",
            value: formatDay(m.due),
            note: "Or the next working day",
          },
        ]}
      />
      {m.missing.length ? (
        <section>
          <Heading
            title="Still without a VAT form"
            note="Dated this month. Not in the figures above until a form is issued."
          />
          <TableFrame>
            <thead>
              <tr>
                <th scope="col">Document</th>
                <th scope="col">Date</th>
                <th scope="col">Customer</th>
                <th scope="col" className="text-right">
                  Total
                </th>
                <th scope="col">
                  <span className="sr-only">Issue</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {m.missing.map((d) => (
                <tr key={d.id}>
                  <td>
                    <Link
                      href={`/admin/${d.kind === "INVOICE" ? "invoices" : "credit-notes"}/${d.id}`}
                      className="font-mono text-[13px] font-medium hover:text-primary hover:underline"
                    >
                      {d.number}
                    </Link>
                  </td>
                  <td className="whitespace-nowrap">{formatDay(d.day)}</td>
                  <td>{d.party}</td>
                  <td className="text-right tabular-nums">{money(d.total)}</td>
                  <td className="text-right">
                    <Link
                      href={`/admin/vat/new?${d.kind === "INVOICE" ? "invoice" : "credit"}=${d.id}`}
                      className="font-medium whitespace-nowrap text-primary hover:underline"
                    >
                      Issue {d.kind === "INVOICE" ? "6.3" : "6.7"}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </TableFrame>
        </section>
      ) : null}

      {m.rates.length ? (
        <section>
          <Heading title="Sales by VAT rate" note="After credit notes." />
          <TableFrame>
            <thead>
              <tr>
                <th scope="col">Rate</th>
                <th scope="col" className="text-right">
                  Sales without VAT
                </th>
                <th scope="col" className="text-right">
                  VAT
                </th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {m.rates.map((r) => (
                <tr key={r.rate}>
                  <td>{r.rate ? `${r.rate}%` : "No VAT"}</td>
                  <td className="text-right">{money(r.value)}</td>
                  <td className="text-right">{money(r.vat)}</td>
                </tr>
              ))}
            </tbody>
          </TableFrame>
        </section>
      ) : null}

      <section>
        <Heading
          title="Forms issued"
          note="Mushak 6.3 for sales, 6.7 for credit notes."
        />
        {m.rows.length ? (
          <TableFrame>
            <thead>
              <tr>
                <th scope="col">Form</th>
                <th scope="col">Issued</th>
                <th scope="col">Buyer</th>
                <th scope="col" className="text-right">
                  Value
                </th>
                <th scope="col" className="text-right">
                  VAT
                </th>
              </tr>
            </thead>
            <tbody>
              {m.rows.map((r) => (
                <tr
                  key={r.id}
                  className={r.cancelled ? "text-muted-foreground" : undefined}
                >
                  <td>
                    <Link
                      href={`/admin/vat/${r.id}`}
                      className="font-medium whitespace-nowrap hover:text-primary hover:underline"
                    >
                      {r.kind === "INVOICE" ? "6.3" : "6.7"} ·{" "}
                      <span className="font-mono text-[13px]">{r.number}</span>
                    </Link>
                    {r.source ? (
                      <span className="block text-xs text-muted-foreground">
                        {r.source.number}
                      </span>
                    ) : null}
                  </td>
                  <td className="whitespace-nowrap">{formatDay(r.day)}</td>
                  <td>
                    {r.buyer}
                    <span className="block text-xs text-muted-foreground">
                      {r.bin ? `BIN ${r.bin}` : "No BIN"}
                    </span>
                    {r.cancelled ? <Pill tone="gray">Cancelled</Pill> : null}
                    {!r.cancelled &&
                    r.kind === "INVOICE" &&
                    r.value + r.vat > LARGE_SALE ? (
                      <Pill tone="blue">Also in Mushak 6.10</Pill>
                    ) : null}
                  </td>
                  <td className="text-right tabular-nums">
                    {r.cancelled
                      ? "-"
                      : money(r.kind === "INVOICE" ? r.value : -r.value)}
                  </td>
                  <td className="text-right tabular-nums">
                    {r.cancelled
                      ? "-"
                      : money(r.kind === "INVOICE" ? r.vat : -r.vat)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className={totalRow}>
                <th scope="row" colSpan={3}>
                  Total
                </th>
                <td className="text-right">
                  {money(m.sales.value - m.credits.value)}
                </td>
                <td className="text-right">{money(m.vat)}</td>
              </tr>
            </tfoot>
          </TableFrame>
        ) : (
          <EmptyState
            icon={ReceiptText}
            title="No forms this month"
            text="Open a sent invoice and issue its Mushak 6.3."
          />
        )}
      </section>

      {m.bought.length ? (
        <section>
          <Heading
            title="VAT on purchases"
            note="Received purchases with VAT on the supplier's bill, less their credit notes. VAT paid at customs isn't here."
          />
          {incomplete ? (
            <div className="mb-3">
              <Notice>
                {incomplete === 1
                  ? "1 purchase has"
                  : `${incomplete} purchases have`}{" "}
                no bill number or supplier BIN. VAT can only be claimed with the
                supplier&apos;s valid Mushak 6.3.
              </Notice>
            </div>
          ) : null}
          <TableFrame>
            <thead>
              <tr>
                <th scope="col">Purchase</th>
                <th scope="col">Date</th>
                <th scope="col">Supplier</th>
                <th scope="col" className="text-right">
                  Value
                </th>
                <th scope="col" className="text-right">
                  VAT
                </th>
              </tr>
            </thead>
            <tbody>
              {m.bought.map((b) => (
                <tr key={b.id}>
                  <td>
                    <Link
                      href={`/admin/purchases/${b.id}`}
                      className="font-mono text-[13px] font-medium hover:text-primary hover:underline"
                    >
                      {b.number}
                    </Link>
                    <span className="block text-xs text-muted-foreground">
                      {b.bill ? `Bill ${b.bill}` : "No bill number"}
                    </span>
                  </td>
                  <td className="whitespace-nowrap">{formatDay(b.day)}</td>
                  <td>
                    {b.supplier}
                    <span className="block text-xs text-muted-foreground">
                      {b.bin ? `BIN ${b.bin}` : "No BIN"}
                    </span>
                  </td>
                  <td className="text-right tabular-nums">{money(b.value)}</td>
                  <td className="text-right tabular-nums">{money(b.vat)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className={totalRow}>
                <th scope="row" colSpan={4}>
                  Total
                </th>
                <td className="text-right">{money(m.boughtVat)}</td>
              </tr>
            </tfoot>
          </TableFrame>
        </section>
      ) : null}
      {m.kept || m.taxPaid ? (
        <p className="text-sm text-muted-foreground">
          Also this month, VAT and AIT together: customers kept back{" "}
          {money(m.kept)}, and you paid {money(m.taxPaid)} to the government.
          Your accountant splits these for the return.
        </p>
      ) : null}
    </div>
  );
}
