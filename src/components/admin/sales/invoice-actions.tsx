// src/components/admin/sales/invoice-actions.tsx
// Client controls on an invoice's page: share it (email with PDF, WhatsApp, link, PDF),
// mark it sent, copy, void and delete it (admins).
"use client";

import { Ban } from "lucide-react";
import { useConfirm } from "@/components/admin/shared/confirm-dialog";
import { DeleteRecord } from "@/components/admin/shared/delete-record";
import { Problem } from "@/components/admin/shared/problem";
import { btn } from "@/components/admin/shared/styles";
import { useRun } from "@/components/admin/shared/use-run";
import {
  deleteInvoice,
  duplicateInvoice,
  markInvoiceSent,
  sendInvoiceEmail,
  voidInvoice,
} from "@/lib/admin/sales/invoice-actions";
import { CopyButton } from "./copy-button";
import { type ShareProps, ShareTools } from "./share-tools";

export const InvoiceShareTools = (props: ShareProps) => (
  <ShareTools
    word="invoice"
    sentHint="Handed it over or printed it?"
    mailNote="with the PDF attached."
    mailExample="e.g. Please arrange the payment by the due date…"
    onSent={markInvoiceSent}
    onEmail={sendInvoiceEmail}
    {...props}
  />
);

export function InvoiceMore({
  id,
  number,
  canVoid,
  canDelete,
}: {
  id: string;
  number: string;
  /** Not void and nothing paid. */
  canVoid: boolean;
  /** Admins, and only without payments. */
  canDelete: boolean;
}) {
  const change = useRun();
  const [confirm, confirmDialog] = useConfirm();
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <CopyButton copy={change} onCopy={() => duplicateInvoice(id)} />
        {canVoid ? (
          <button
            type="button"
            disabled={change.pending}
            onClick={async () => {
              if (
                await confirm({
                  title: "Void invoice",
                  message: (
                    <>
                      Void <span className="font-mono">{number}</span>? It stays
                      in the list with its number, but no longer counts as money
                      owed.
                    </>
                  ),
                  tip: "To change the amounts instead, edit the invoice.",
                  confirmLabel: "Void invoice",
                  tone: "danger",
                })
              )
                change.run(() => voidInvoice(id));
            }}
            className={btn}
          >
            <Ban className="size-4" aria-hidden="true" />
            Void
          </button>
        ) : null}
        {canDelete ? (
          <DeleteRecord
            title="Delete invoice"
            onDelete={() => deleteInvoice(id)}
          >
            Delete invoice <span className="font-mono">{number}</span> and its
            history? Its number won&apos;t be used again: voiding keeps a record
            instead. This can&apos;t be undone.
          </DeleteRecord>
        ) : null}
      </div>
      <Problem>{change.error}</Problem>
      {confirmDialog}
    </div>
  );
}
