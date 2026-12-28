// src/components/quotations/receipt-sheet.tsx
// The money receipt on its admin page, laid out like the PDF. Server component.
import Link from "next/link";
import { formatPrice } from "@/lib/catalog/format";
import { poLabel } from "@/lib/customer-po/po";
import type { ReceiptDoc } from "@/lib/payments/document";
import { formatDay } from "@/lib/quotations/dates";
import { takaInWords } from "@/lib/quotations/totals";
import {
  MetaStrip,
  Parties,
  SheetFrame,
  SheetSection,
  SignBlock,
  sheetHead,
  sheetLabel,
} from "./sheet-parts";

export function ReceiptSheet({
  r,
  className,
}: {
  r: ReceiptDoc;
  className?: string;
}) {
  const by = r.receivedBy;
  return (
    <SheetFrame
      kind="Money Receipt"
      number={r.number}
      seller={r.seller}
      className={className}
    >
      <MetaStrip
        cells={[
          ["Payment date", formatDay(r.date)],
          ["Payment mode", r.mode],
          ["Reference", r.reference],
          ["Receipt number", r.number],
        ]}
      />
      <Parties
        label="Received From"
        to={r.from}
        contactName={r.from.company ? r.from.name : null}
        signer={by}
        seller={r.seller}
      />

      <div className="mt-6 grid overflow-hidden rounded-lg border @xl:grid-cols-[minmax(0,1fr)_17rem]">
        <div className="px-4 py-3.5">
          <p className={sheetLabel}>Amount in words</p>
          <p className="mt-1 italic">{takaInWords(r.amount)}</p>
          {r.bankCharges ? (
            <p className="mt-1 text-xs text-muted-foreground">
              Bank charges deducted: {formatPrice(r.bankCharges)}
            </p>
          ) : null}
          {r.taxDeducted ? (
            <p className="mt-1 text-xs text-muted-foreground">
              VAT/AIT deducted at source: {formatPrice(r.taxDeducted)}
            </p>
          ) : null}
        </div>
        <div className="flex flex-col justify-center bg-primary px-4 py-3.5 text-primary-foreground @xl:items-end">
          <p className="text-[11px] font-semibold tracking-wider uppercase">
            Amount received
          </p>
          <p className="font-heading text-2xl font-semibold tabular-nums">
            {formatPrice(r.amount)}
          </p>
        </div>
      </div>

      {r.allocations.length || r.refunds.length ? (
        <div className="mt-6 overflow-x-auto">
          <table className="w-full min-w-[30rem] text-left">
            <thead className={sheetHead}>
              <tr>
                <th scope="col">Payment for invoice</th>
                <th scope="col">Invoice date</th>
                <th scope="col" className="text-right">
                  Invoice amount
                </th>
                <th scope="col" className="text-right">
                  Amount paid
                </th>
              </tr>
            </thead>
            <tbody className="divide-y border-b">
              {r.allocations.map((a) => (
                <tr key={a.invoiceId}>
                  <td className="px-3 py-3">
                    <Link
                      href={`/admin/invoices/${a.invoiceId}`}
                      className="font-mono text-[13px] font-semibold text-primary hover:underline"
                    >
                      {a.invoiceNumber}
                    </Link>
                    {a.po ? (
                      <span className="block text-xs text-muted-foreground">
                        PO No: {poLabel(a.po)}
                      </span>
                    ) : null}
                  </td>
                  <td className="px-3 py-3">{formatDay(a.invoiceDate)}</td>
                  <td className="px-3 py-3 text-right tabular-nums">
                    {formatPrice(a.invoiceTotal)}
                  </td>
                  <td className="px-3 py-3 text-right font-semibold tabular-nums">
                    {formatPrice(a.amount)}
                  </td>
                </tr>
              ))}
              {r.unused > 0 ? (
                <tr>
                  <td colSpan={3} className="px-3 py-3">
                    {r.po
                      ? `Advance against PO No: ${poLabel(r.po)}`
                      : "Advance, to be adjusted against future invoices"}
                  </td>
                  <td className="px-3 py-3 text-right font-semibold tabular-nums">
                    {formatPrice(r.unused)}
                  </td>
                </tr>
              ) : null}
              {r.refunds.map((f) => (
                <tr key={f.id}>
                  <td colSpan={3} className="px-3 py-3">
                    Paid back on {formatDay(f.date)}, refund {f.number}
                  </td>
                  <td className="px-3 py-3 text-right font-semibold tabular-nums">
                    {formatPrice(f.amount)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-5 text-muted-foreground">
          {r.po
            ? `Received as an advance against PO No: ${poLabel(r.po)}. `
            : "Received as an advance, not yet applied to an invoice. "}
          Edit the payment to apply it when the invoice is made.
        </p>
      )}

      {r.notes ? (
        <SheetSection title="Notes">
          <p className="whitespace-pre-line">{r.notes}</p>
        </SheetSection>
      ) : null}

      <div className="mt-8 grid gap-6 @xl:grid-cols-2 @xl:[&>*:last-child]:justify-self-end">
        <SignBlock
          lead="Received by,"
          signer={by}
          name={by?.name ?? r.seller.name}
          lines={[by?.designation, by ? r.seller.name : null]}
        />
        <SignBlock
          name="Authorised signature"
          lines={[`For ${r.seller.name}`]}
        />
      </div>
      {r.receiptNote ? (
        <p className="mt-6 text-xs text-muted-foreground">{r.receiptNote}</p>
      ) : null}
    </SheetFrame>
  );
}
