// src/components/admin/payment-actions.tsx
// Delete a payment (admins). The invoices it paid become unpaid again.
"use client";

import { Trash2 } from "lucide-react";
import { useState } from "react";
import { deletePayment } from "@/lib/admin/payment-actions";
import { cn } from "@/lib/utils";
import { DeleteDialog } from "./content-form-parts";
import { btn } from "./styles";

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
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          btn,
          "text-destructive hover:border-destructive/40 hover:bg-destructive/5",
        )}
      >
        <Trash2 className="size-4" aria-hidden="true" />
        Delete
      </button>
      {open ? (
        <DeleteDialog
          title="Delete payment"
          onClose={() => setOpen(false)}
          onDelete={() => deletePayment(id)}
        >
          <p className="text-sm">
            Delete payment <span className="font-mono">{number}</span>?
            {invoices.length
              ? ` ${invoices.join(", ")} will show as unpaid again.`
              : ""}{" "}
            This can&apos;t be undone.
          </p>
        </DeleteDialog>
      ) : null}
    </>
  );
}
