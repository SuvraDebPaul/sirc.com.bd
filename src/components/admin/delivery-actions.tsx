// src/components/admin/delivery-actions.tsx
// Moving a delivery challan along: dispatch, confirm it was received, cancel, delete (admins).
"use client";

import { Ban, CheckCheck, Loader2, Trash2, Truck } from "lucide-react";
import {
  useActionState,
  useEffect,
  useId,
  useState,
  useTransition,
} from "react";
import type { AdminActionState } from "@/lib/admin/actions";
import {
  cancelDelivery,
  deleteDelivery,
  dispatchDelivery,
  markDelivered,
} from "@/lib/admin/delivery-actions";
import { dhakaToday } from "@/lib/quotations/dates";
import { cn } from "@/lib/utils";
import { useConfirm } from "./confirm-dialog";
import { DeleteDialog, Field } from "./content-form-parts";
import { Dialog } from "./dialog";
import { btn, input, primary } from "./styles";

function DeliveredDialog({
  id,
  number,
  defaultReceiver,
  onClose,
}: {
  id: string;
  number: string;
  defaultReceiver: string;
  onClose: () => void;
}) {
  const uid = useId();
  const [state, action, pending] = useActionState<AdminActionState, FormData>(
    markDelivered,
    {},
  );
  useEffect(() => {
    if (state.ok) onClose();
  }, [state, onClose]);
  return (
    <Dialog
      title={`${number} delivered`}
      description="Record who received the goods. The sales order moves to Delivered once every unit has arrived."
      onClose={onClose}
    >
      <form action={action} className="space-y-4">
        <input type="hidden" name="id" value={id} />
        <Field id={`${uid}-by`} label="Received by">
          <input
            id={`${uid}-by`}
            name="receivedBy"
            defaultValue={defaultReceiver}
            maxLength={120}
            placeholder="Name of the person who signed the challan"
            className={input}
          />
        </Field>
        <Field id={`${uid}-on`} label="Received on">
          <input
            id={`${uid}-on`}
            name="deliveredOn"
            type="date"
            max={dhakaToday()}
            defaultValue={dhakaToday()}
            className={input}
          />
        </Field>
        {state.error ? (
          <p role="alert" className="text-sm text-destructive">
            {state.error}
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
              <CheckCheck className="size-4" aria-hidden="true" />
            )}
            Mark delivered
          </button>
        </div>
      </form>
    </Dialog>
  );
}

export function DeliveryStatusTools({
  id,
  number,
  status,
  receiver,
  warnings = [],
  certificates = 0,
}: {
  id: string;
  number: string;
  status: "DRAFT" | "DISPATCHED" | "DELIVERED" | "CANCELLED";
  /** What doesn't match the stock, asked about before the goods leave. */
  warnings?: string[];
  /** Valid warranty certificates made for it. */
  certificates?: number;
  /** Suggested "received by": the contact person. */
  receiver: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [delivering, setDelivering] = useState(false);
  const [confirm, confirmDialog] = useConfirm();
  if (status === "DELIVERED" || status === "CANCELLED") return null;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {status === "DRAFT" ? (
          <button
            type="button"
            disabled={pending}
            onClick={async () => {
              if (
                warnings.length &&
                !(await confirm({
                  title: "Dispatch anyway?",
                  message:
                    "The goods can still go out, but these don't match the stock:",
                  details: warnings,
                  tip: "Until they're corrected, they show under “Needs fixing” in Stock.",
                  confirmLabel: "Dispatch anyway",
                  cancelLabel: "Go back",
                }))
              )
                return;
              start(async () => {
                const res = await dispatchDelivery(id);
                setError(res.error ?? null);
              });
            }}
            className={primary}
          >
            {pending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Truck className="size-4" aria-hidden="true" />
            )}
            Mark dispatched
          </button>
        ) : null}
        <button
          type="button"
          disabled={pending}
          onClick={() => setDelivering(true)}
          className={status === "DISPATCHED" ? primary : btn}
        >
          <CheckCheck className="size-4" aria-hidden="true" />
          Mark delivered
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={async () => {
            if (
              await confirm({
                title: "Cancel challan",
                message: (
                  <>
                    Cancel <span className="font-mono">{number}</span>? It stays
                    on record with its number, and its items go back to “left to
                    deliver” on the order.
                    {certificates
                      ? " Its warranty certificates become void."
                      : ""}
                  </>
                ),
                confirmLabel: "Cancel challan",
                tone: "danger",
              })
            )
              start(async () => {
                const res = await cancelDelivery(id);
                setError(res.error ?? null);
              });
          }}
          className={btn}
        >
          <Ban className="size-4" aria-hidden="true" />
          Cancel challan
        </button>
      </div>
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {confirmDialog}
      {delivering ? (
        <DeliveredDialog
          id={id}
          number={number}
          defaultReceiver={receiver}
          onClose={() => setDelivering(false)}
        />
      ) : null}
    </div>
  );
}

export function DeleteDeliveryButton({
  id,
  number,
}: {
  id: string;
  number: string;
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
          title="Delete challan"
          onClose={() => setOpen(false)}
          onDelete={() => deleteDelivery(id)}
        >
          <p className="text-sm">
            Delete <span className="font-mono font-semibold">{number}</span> for
            good? Its items go back to “left to deliver” on the order, and the
            order's status steps back if this challan had moved it. To keep a
            record instead, cancel it.
          </p>
        </DeleteDialog>
      ) : null}
    </>
  );
}
