// src/components/admin/po-forms.tsx
// The customer's purchase order: its number, date and uploaded copy. The same fields are used
// by "Receive PO" on a quotation and by the editor on a PO that's already recorded.
"use client";

import {
  FileCheck2,
  FileUp,
  Loader2,
  PencilLine,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  startTransition,
  useActionState,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import type { DocSaveState } from "@/lib/admin/document-input";
import {
  deletePurchaseOrder,
  getPoTicket,
  savePurchaseOrder,
} from "@/lib/admin/po-actions";
import type { PoFile, PoRef } from "@/lib/customer-po/po";
import {
  MAX_UPLOAD_BYTES,
  uploadToCloudinary,
} from "@/lib/images/upload-client";
import { cn } from "@/lib/utils";
import { DeleteDialog, Field } from "./content-form-parts";
import { Dialog } from "./dialog";
import { btn, input, primary } from "./styles";

const ACCEPT = "application/pdf,image/jpeg,image/png,image/webp";

/**
 * The PO copy: picked first, uploaded when the form is saved, so nothing is stored if the
 * dialog is closed. A failed save keeps the upload, so trying again doesn't send it twice.
 */
export function usePoFile() {
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const done = useRef<{ file: File; saved: PoFile } | null>(null);

  const pick = (f: File | null) => {
    setError(null);
    if (f && !ACCEPT.split(",").includes(f.type))
      return setError("Choose a PDF or a photo (JPG, PNG or WebP).");
    if (f && f.size > MAX_UPLOAD_BYTES)
      return setError("The file is over 10 MB.");
    setFile(f);
  };

  /** Uploads the picked file into the form data. False when the upload failed. */
  const addTo = async (data: FormData) => {
    if (!file) return true;
    setError(null);
    try {
      if (done.current?.file !== file) {
        setStatus("Uploading… 0%");
        const ticket = await getPoTicket();
        if ("error" in ticket) throw new Error(ticket.error);
        const res = await uploadToCloudinary(file, ticket, (p) =>
          setStatus(`Uploading… ${p}%`),
        );
        done.current = {
          file,
          saved: {
            publicId: res.public_id,
            format: res.format,
            name: file.name.slice(-160),
          },
        };
      }
      data.set("poFile", JSON.stringify(done.current?.saved));
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed.");
      return false;
    } finally {
      setStatus(null);
    }
  };
  return { file, pick, addTo, status, error };
}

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
  const ref = useRef<HTMLInputElement>(null);
  const { file, pick, status, error } = upload;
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
      <div className="space-y-1.5">
        <p className="text-sm font-medium">PO copy</p>
        <input
          ref={ref}
          type="file"
          accept={ACCEPT}
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) pick(f);
          }}
        />
        <div className="flex items-center gap-3 rounded-lg border border-dashed px-3 py-2.5">
          {file || po?.fileName ? (
            <FileCheck2
              className="size-5 shrink-0 text-emerald-600"
              aria-hidden="true"
            />
          ) : (
            <FileUp
              className="size-5 shrink-0 text-muted-foreground"
              aria-hidden="true"
            />
          )}
          <p className="min-w-0 flex-1 truncate text-sm">
            {status ?? file?.name ?? po?.fileName ?? (
              <span className="text-muted-foreground">
                PDF or photo, up to 10 MB
              </span>
            )}
          </p>
          {file && !status ? (
            <button
              type="button"
              onClick={() => pick(null)}
              aria-label="Don't use this file"
              className="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-muted"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          ) : null}
          <button
            type="button"
            disabled={Boolean(status)}
            onClick={() => ref.current?.click()}
            className={cn(btn, "h-8 shrink-0 text-xs")}
          >
            {file || po?.fileName ? "Replace" : "Choose file"}
          </button>
        </div>
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : (
          <p className="text-xs text-muted-foreground">
            Only signed-in staff can open it. You can also add it later.
          </p>
        )}
      </div>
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
