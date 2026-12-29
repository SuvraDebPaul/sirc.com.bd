// src/components/admin/sales/payment-actions.tsx
// Delete a payment (admins). The invoices it paid become unpaid again.
"use client";

import { DeleteRecord } from "@/components/admin/shared/delete-record";
import { deletePayment } from "@/lib/admin/sales/payment-actions";

export function DeletePayment({
  id,
  number,
  invoices,
}: {
  id: string;
  number: string;
  /** Invoice numbers it was applied to. */
  invoices: string[];
}) {
  return (
    <DeleteRecord title="Delete payment" onDelete={() => deletePayment(id)}>
      Delete payment <span className="font-mono">{number}</span>?
      {invoices.length
        ? ` ${invoices.join(", ")} will show as unpaid again.`
        : ""}{" "}
      This can&apos;t be undone.
    </DeleteRecord>
  );
}
