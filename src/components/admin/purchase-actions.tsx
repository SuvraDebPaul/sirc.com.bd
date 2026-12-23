// src/components/admin/purchase-actions.tsx
// Moving a purchase along: ordered, goods received, cancelled; the supplier's bill; and
// deleting it (admins).
"use client";

import {
  Ban,
  Loader2,
  PackageCheck,
  PencilLine,
  ReceiptText,
  RotateCcw,
  Send,
} from "lucide-react";
import {
  startTransition,
  useActionState,
  useEffect,
  useId,
  useState,
  useTransition,
} from "react";
import type { DocSaveState } from "@/lib/admin/document-input";
import {
  deletePurchase,
  getBillTicket,
  saveBill,
  setPurchaseStatus,
} from "@/lib/admin/purchase-actions";
import { dueDateFor } from "@/lib/invoices/terms";
import { dhakaToday } from "@/lib/quotations/dates";
import type { PurchaseStatus } from "../../../generated/prisma/enums";
import { useConfirm } from "./confirm-dialog";
import { Field } from "./content-form-parts";
import { Dialog } from "./dialog";
import { PrivateFilePicker, usePrivateFile } from "./private-file";
import { DeleteRecord } from "./purchase-parts";
import { btn, input, primary } from "./styles";

function ReceivedDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const uid = useId();
  const [on, setOn] = useState(dhakaToday());
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <Dialog
      title="Goods received"
      description="Everything on this purchase has arrived. If something is short, edit the quantities first and put the rest on another purchase."
      onClose={onClose}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const res = await setPurchaseStatus(id, "RECEIVED", on);
            if (res.error) setError(res.error);
            else onClose();
          });
        }}
        className="space-y-4"
      >
        <Field id={`${uid}-on`} label="Received on">
          <input
            id={`${uid}-on`}
            type="date"
            max={dhakaToday()}
            value={on}
            onChange={(e) => setOn(e.target.value)}
            className={input}
          />
        </Field>
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <div className="flex justify-end gap-3 border-t pt-4">
          <button type="button" onClick={onClose} className={btn}>
            Cancel
          </button>
          <button type="submit" disabled={pending} className={primary}>
            {pending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <PackageCheck className="size-4" aria-hidden="true" />
            )}
            Goods received
          </button>
        </div>
      </form>
    </Dialog>
  );
}

export function PurchaseStatusTools({
  id,
  number,
  status,
}: {
  id: string;
  number: string;
  status: PurchaseStatus;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [receiving, setReceiving] = useState(false);
  const [confirm, confirmDialog] = useConfirm();
  const move = (to: PurchaseStatus) =>
    start(async () => {
      const res = await setPurchaseStatus(id, to);
      setError(res.error ?? null);
    });
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {status === "DRAFT" ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => move("ORDERED")}
            className={primary}
          >
            <Send className="size-4" aria-hidden="true" />
            Mark ordered
          </button>
        ) : null}
        {status === "DRAFT" || status === "ORDERED" ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => setReceiving(true)}
            className={status === "ORDERED" ? primary : btn}
          >
            <PackageCheck className="size-4" aria-hidden="true" />
            Goods received
          </button>
        ) : null}
        {status === "ORDERED" ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => move("DRAFT")}
            className={btn}
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            Back to draft
          </button>
        ) : null}
        {status === "RECEIVED" ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => move("ORDERED")}
            className={btn}
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            Not received yet
          </button>
        ) : null}
        {status === "CANCELLED" ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => move("DRAFT")}
            className={btn}
          >
            <RotateCcw className="size-4" aria-hidden="true" />
            Reopen
          </button>
        ) : null}
        {status === "DRAFT" || status === "ORDERED" ? (
          <button
            type="button"
            disabled={pending}
            onClick={async () => {
              if (
                await confirm({
                  title: "Cancel purchase",
                  message: (
                    <>
                      Cancel <span className="font-mono">{number}</span>? It
                      stays on record with its number, and items bought for a
                      sales order can be ordered again.
                    </>
                  ),
                  confirmLabel: "Cancel purchase",
                  cancelLabel: "Keep it",
                  tone: "danger",
                })
              )
                move("CANCELLED");
            }}
            className={btn}
          >
            <Ban className="size-4" aria-hidden="true" />
            Cancel purchase
          </button>
        ) : null}
        {pending ? (
          <Loader2
            className="size-4 animate-spin self-center text-muted-foreground"
            aria-label="Saving"
          />
        ) : null}
      </div>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {confirmDialog}
      {receiving ? (
        <ReceivedDialog id={id} onClose={() => setReceiving(false)} />
      ) : null}
    </div>
  );
}

export type BillValues = {
  number: string;
  date: string;
  due: string;
  fileName: string | null;
};

function BillDialog({
  id,
  bill,
  termDays,
  onClose,
}: {
  id: string;
  bill: BillValues | null;
  termDays: number;
  onClose: () => void;
}) {
  const uid = useId();
  const upload = usePrivateFile(getBillTicket, "billFile");
  const [date, setDate] = useState(bill?.date ?? dhakaToday());
  const [due, setDue] = useState(
    bill?.due ?? dueDateFor(dhakaToday(), termDays),
  );
  const [number, setNumber] = useState(bill?.number ?? "");
  const [state, action, pending] = useActionState<DocSaveState, FormData>(
    saveBill,
    {},
  );
  const errors = state.fieldErrors ?? {};
  const busy = pending || Boolean(upload.status);
  useEffect(() => {
    if (state.ok) onClose();
  }, [state, onClose]);
  return (
    <Dialog
      title={bill ? "Edit their bill" : "Add their bill"}
      description="The supplier's own invoice for this purchase."
      onClose={onClose}
    >
      <form
        noValidate
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          const data = new FormData();
          data.set("id", id);
          data.set("billNumber", number);
          data.set("billDate", date);
          data.set("dueDate", due);
          if (await upload.addTo(data)) startTransition(() => action(data));
        }}
        className="space-y-4"
      >
        <Field
          id={`${uid}-number`}
          label="Bill or invoice number"
          error={errors.billNumber}
        >
          <input
            id={`${uid}-number`}
            value={number}
            maxLength={80}
            autoComplete="off"
            placeholder="As written on their bill"
            onChange={(e) => setNumber(e.target.value)}
            aria-invalid={Boolean(errors.billNumber)}
            className={input}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id={`${uid}-date`} label="Bill date" error={errors.billDate}>
            <input
              id={`${uid}-date`}
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                if (e.target.value)
                  setDue(dueDateFor(e.target.value, termDays));
              }}
              aria-invalid={Boolean(errors.billDate)}
              className={input}
            />
          </Field>
          <Field
            id={`${uid}-due`}
            label="Pay by"
            error={errors.dueDate}
            hint="From the supplier's payment terms."
          >
            <input
              id={`${uid}-due`}
              type="date"
              value={due}
              min={date}
              onChange={(e) => setDue(e.target.value)}
              aria-invalid={Boolean(errors.dueDate)}
              className={input}
            />
          </Field>
        </div>
        <PrivateFilePicker
          label="Copy of the bill"
          upload={upload}
          current={bill?.fileName}
        />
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
            Save bill
          </button>
        </div>
      </form>
    </Dialog>
  );
}

export function BillButton(props: {
  id: string;
  bill: BillValues | null;
  /** The supplier's payment terms. */
  termDays: number;
}) {
  const [open, setOpen] = useState(false);
  const Icon = props.bill ? PencilLine : ReceiptText;
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={btn}>
        <Icon className="size-4" aria-hidden="true" />
        {props.bill ? "Edit bill" : "Add their bill"}
      </button>
      {open ? <BillDialog {...props} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

export function DeletePurchase({ id, number }: { id: string; number: string }) {
  return (
    <DeleteRecord title="Delete purchase" onDelete={() => deletePurchase(id)}>
      Delete purchase <span className="font-mono">{number}</span>, with its bill
      copy and notes? This can&apos;t be undone. To keep it on record, cancel it
      instead.
    </DeleteRecord>
  );
}
