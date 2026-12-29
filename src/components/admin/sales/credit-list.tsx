// src/components/admin/sales/credit-list.tsx
// The credit notes on an invoice or a purchase, or the refunds out of a payment.

import { DocRow, DocRows } from "@/components/admin/shared/lists/doc-rows";
import { formatDay } from "@/lib/dates";

export const CreditList = ({
  rows,
}: {
  rows: {
    id: string;
    href: string;
    number: string;
    date: Date | string;
    note?: string;
    amount: string;
  }[];
}) => (
  <div className="-mx-3 -my-2.5">
    <DocRows>
      {rows.map((r) => (
        <DocRow
          key={r.id}
          href={r.href}
          title={r.number}
          note={[formatDay(r.date), r.note].filter(Boolean).join(" · ")}
        >
          <span className="font-semibold tabular-nums">{r.amount}</span>
        </DocRow>
      ))}
    </DocRows>
  </div>
);
