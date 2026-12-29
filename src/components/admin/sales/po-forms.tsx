// src/components/admin/sales/po-forms.tsx
// The customer's purchase order: its number, date and uploaded copy. The same fields are used
// by "Receive PO" on a quotation and by the editor on a PO that's already recorded.
"use client";

import { PencilLine, Plus, Trash2 } from "lucide-react";
import {
  startTransition,
  useActionState,
  useEffect,
  useId,
  useState,
} from "react";
import { DeleteDialog } from "@/components/admin/shared/delete-record";
import { Dialog, DialogButtons } from "@/components/admin/shared/dialog";
import { ErrorText, TextField } from "@/components/admin/shared/forms/fields";
import {
  PrivateFilePicker,
  usePrivateFile,
} from "@/components/admin/shared/forms/private-file";
import { btn } from "@/components/admin/shared/styles";
import {
  deletePurchaseOrder,
  getPoTicket,
  savePurchaseOrder,
} from "@/lib/admin/sales/po-actions";
import type { DocSaveState } from "@/lib/admin/shared/document-input";
import type { PoRef } from "@/lib/documents/customer-po";
import { answered } from "@/lib/forms/answered";
import { cn } from "@/lib/utils";

/** The PO copy, uploaded when the form is saved. */
export const usePoFile = () => usePrivateFile(getPoTicket, "poFile");

export function PoFields({
  uid,
  errors,
  upload,
  po,
}: {
  uid: string;
  errors: Record<string, string>;
  upload: ReturnType<typeof usePoFile>;
  /** Set when correcting a recorded PO. */
  po?: PoRef | null;
}) {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          id={`${uid}-po`}
          label="PO number"
          error={errors.poNumber}
          name="poNumber"
          maxLength={80}
          autoComplete="off"
          defaultValue={po?.number}
          placeholder="As written on their PO"
        />
        <TextField
          id={`${uid}-poDate`}
          label="PO date"
          error={errors.poDate}
          name="poDate"
          type="date"
          defaultValue={po?.date}
        />
      </div>
      <PrivateFilePicker
        label="PO copy"
        upload={upload}
        current={po?.fileName}
      />
    </>
  );
}

/** "Add PO" on an order made without one, or "Edit" on a recorded PO. */
export function PoEditButton({
  quotationId,
  po,
}: {
  quotationId: string;
  po: PoRef | null;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={btn}>
        {po ? (
          <PencilLine className="size-4" aria-hidden="true" />
        ) : (
          <Plus className="size-4" aria-hidden="true" />
        )}
        {po ? "Edit" : "Add their PO"}
      </button>
      {open ? (
        <PoDialog
          quotationId={quotationId}
          po={po}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  );
}

function PoDialog({
  quotationId,
  po,
  onClose,
}: {
  quotationId: string;
  po: PoRef | null;
  onClose: () => void;
}) {
  const uid = useId();
  const upload = usePoFile();
  const [state, action, pending] = useActionState<DocSaveState, FormData>(
    answered(savePurchaseOrder),
    {},
  );
  const errors = state.fieldErrors ?? {};
  const busy = pending || Boolean(upload.status);
  useEffect(() => {
    if (state.ok) onClose();
  }, [state, onClose]);
  return (
    <Dialog
      title={po ? "Edit purchase order" : "Add their purchase order"}
      description="The challans, invoices and receipts of this deal pick it up on their own."
      onClose={onClose}
    >
      <form
        noValidate
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          const data = new FormData(e.currentTarget);
          if (await upload.addTo(data)) startTransition(() => action(data));
        }}
        className="space-y-4"
      >
        <input type="hidden" name="quotationId" value={quotationId} />
        <PoFields uid={uid} errors={errors} upload={upload} po={po} />
        <ErrorText>{!Object.keys(errors).length && state.error}</ErrorText>
        <DialogButtons onClose={onClose} pending={busy}>
          Save PO
        </DialogButtons>
      </form>
    </Dialog>
  );
}

/** Admins: takes a PO recorded by mistake off the deal. */
export function DeletePo({ id, number }: { id: string; number: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(btn, "text-muted-foreground hover:text-destructive")}
      >
        <Trash2 className="size-4" aria-hidden="true" />
        Remove
      </button>
      {open ? (
        <DeleteDialog
          title="Remove purchase order"
          onClose={() => setOpen(false)}
          onDelete={async () => {
            const res = await deletePurchaseOrder(id);
            if (res.ok) setOpen(false);
            return res;
          }}
        >
          <p className="text-sm">
            Remove <span className="font-mono">{number}</span> and its uploaded
            copy? The sales order, challans, invoices and payments stay, but no
            longer show this PO. This can&apos;t be undone.
          </p>
        </DeleteDialog>
      ) : null}
    </>
  );
}
