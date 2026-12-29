// src/components/admin/sales/delivery-actions.tsx
// Moving a delivery challan along: dispatch, confirm it was received, cancel, delete (admins).
"use client";

import { Ban, CheckCheck, Truck } from "lucide-react";
import {
  useActionState,
  useEffect,
  useId,
  useState,
  useTransition,
} from "react";
import { BusyIcon } from "@/components/admin/shared/busy-icon";
import { useConfirm } from "@/components/admin/shared/confirm-dialog";
import { DeleteRecord } from "@/components/admin/shared/delete-record";
import { Dialog, DialogButtons } from "@/components/admin/shared/dialog";
import { ErrorText, TextField } from "@/components/admin/shared/forms/fields";
import { btn, primary } from "@/components/admin/shared/styles";
import {
  cancelDelivery,
  deleteDelivery,
  dispatchDelivery,
  markDelivered,
} from "@/lib/admin/sales/delivery-actions";
import type { AdminActionState } from "@/lib/admin/shared/actions";
import { dhakaToday } from "@/lib/dates";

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
        <TextField
          id={`${uid}-by`}
          label="Received by"
          name="receivedBy"
          defaultValue={defaultReceiver}
          maxLength={120}
          placeholder="Name of the person who signed the challan"
        />
        <TextField
          id={`${uid}-on`}
          label="Received on"
          name="deliveredOn"
          type="date"
          max={dhakaToday()}
          defaultValue={dhakaToday()}
        />
        <ErrorText>{state.error}</ErrorText>
        <DialogButtons onClose={onClose} pending={pending} icon={CheckCheck}>
          Mark delivered
        </DialogButtons>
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
            <BusyIcon busy={pending} icon={Truck} />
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
      <ErrorText>{error}</ErrorText>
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
  return (
    <DeleteRecord title="Delete challan" onDelete={() => deleteDelivery(id)}>
      Delete <span className="font-mono font-semibold">{number}</span> for good?
      Its items go back to “left to deliver” on the order, and the order's
      status steps back if this challan had moved it. To keep a record instead,
      cancel it.
    </DeleteRecord>
  );
}
