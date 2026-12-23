// src/components/admin/po-forms.tsx
// The customer's purchase order: its number, date and uploaded copy. The same fields are used
// by "Receive PO" on a quotation and by the editor on a PO that's already recorded.
"use client";

import { Loader2, PencilLine, Plus, Trash2 } from "lucide-react";
import {
  startTransition,
  useActionState,
  useEffect,
  useId,
  useState,
} from "react";
import type { DocSaveState } from "@/lib/admin/document-input";
import {
  deletePurchaseOrder,
  getPoTicket,
  savePurchaseOrder,
} from "@/lib/admin/po-actions";
import type { PoRef } from "@/lib/customer-po/po";
import { cn } from "@/lib/utils";
import { DeleteDialog, Field } from "./content-form-parts";
import { Dialog } from "./dialog";
import { PrivateFilePicker, usePrivateFile } from "./private-file";
import { btn, input, primary } from "./styles";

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
        <Field id={`${uid}-po`} label="PO number" error={errors.poNumber}>
          <input
            id={`${uid}-po`}
            name="poNumber"
            maxLength={80}
            autoComplete="off"
            defaultValue={po?.number}
            placeholder="As written on their PO"
            aria-invalid={Boolean(errors.poNumber)}
            className={input}
          />
        </Field>
        <Field id={`${uid}-poDate`} label="PO date" error={errors.poDate}>
          <input
            id={`${uid}-poDate`}
            name="poDate"
            type="date"
            defaultValue={po?.date}
            aria-invalid={Boolean(errors.poDate)}
            className={input}
          />
        </Field>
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
    savePurchaseOrder,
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
        {state.error && !Object.keys(errors).length ? (
          <p role="alert" className="text-sm text-destructive">
            {state.error}
          </p>
        ) : null}
        <div className="flex justify-end gap-3 border-t pt-4">
          <button type="button" onClick={onClose} className={btn}>
            Cancel
          </button>
          <button type="submit" disabled={busy} className={primary}>
            {busy ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : null}
            Save PO
          </button>
        </div>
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
