// src/components/admin/credit-list.tsx
// The credit notes on an invoice or a purchase, or the refunds out of a payment.
import Link from "next/link";
import { formatDay } from "@/lib/quotations/dates";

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
  <ul className="-my-2 divide-y">
    {rows.map((r) => (
      <li
        key={r.id}
        className="relative flex items-center justify-between gap-4 py-2.5 text-sm"
      >
        <div className="min-w-0">
          <Link
            href={r.href}
            className="font-mono text-[13px] font-semibold text-primary after:absolute after:inset-0 hover:underline"
          >
            {r.number}
          </Link>
          <p className="truncate text-xs text-muted-foreground">
            {[formatDay(r.date), r.note].filter(Boolean).join(" · ")}
          </p>
        </div>
        <span className="shrink-0 font-medium tabular-nums">{r.amount}</span>
      </li>
    ))}
  </ul>
);
