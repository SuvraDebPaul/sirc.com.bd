// src/components/admin/sales/quotation-actions.tsx
// Client controls on a quotation's page: share it (email with PDF, WhatsApp, link, PDF),
// record the customer's answer, turn it into an order, copy it, delete it (admins).
"use client";

import {
  ClipboardCheck,
  Loader2,
  ShoppingBag,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import Link from "next/link";
import { startTransition, useActionState, useId, useState } from "react";
import { useConfirm } from "@/components/admin/shared/confirm-dialog";
import { DeleteRecord } from "@/components/admin/shared/delete-record";
import { Dialog, DialogButtons } from "@/components/admin/shared/dialog";
import {
  AreaField,
  SelectField,
  TextField,
} from "@/components/admin/shared/forms/fields";
import { Problem } from "@/components/admin/shared/problem";
import { btn, primary } from "@/components/admin/shared/styles";
import { useRun } from "@/components/admin/shared/use-run";
import { deliveryAreas, districts } from "@/config/commerce";
import {
  convertQuotationToOrder,
  deleteQuotation,
  duplicateQuotation,
  markQuotationSent,
  type QuotationSaveState,
  sendQuotationEmail,
  setQuotationOutcome,
} from "@/lib/admin/sales/quotation-actions";
import { answered } from "@/lib/forms/answered";
import { cn } from "@/lib/utils";
import { CopyButton } from "./copy-button";
import { PoFields, usePoFile } from "./po-forms";
import { type ShareProps, ShareTools } from "./share-tools";

export const QuotationShareTools = (props: ShareProps) => (
  <ShareTools
    word="quotation"
    sentHint="Shared it another way (printed, by hand)?"
    mailNote="with the PDF attached and a link to view and accept it online."
    mailExample="e.g. As discussed on the phone, here is our best price…"
    onSent={markQuotationSent}
    onEmail={sendQuotationEmail}
    {...props}
  />
);

/* -------------------------------------------------------------- outcome */

export function OutcomeButtons({
  id,
  status,
}: {
  id: string;
  status: "SENT" | "ACCEPTED" | "DECLINED";
}) {
  const { run, pending, error } = useRun();
  const [confirm, confirmDialog] = useConfirm();
  const record = (outcome: "ACCEPTED" | "DECLINED") =>
    run(() => setQuotationOutcome(id, outcome));
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {status !== "ACCEPTED" ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => record("ACCEPTED")}
            className={btn}
          >
            <ThumbsUp className="size-4" aria-hidden="true" />
            Customer accepted
          </button>
        ) : null}
        {status !== "DECLINED" ? (
          <button
            type="button"
            disabled={pending}
            onClick={async () => {
              const ok = await confirm({
                title: "Mark as declined",
                message: "Record that the customer said no to this quotation?",
                tip: "The lead (if any) is marked Lost. You can still mark it accepted later.",
                confirmLabel: "Mark as declined",
              });
              if (ok) record("DECLINED");
            }}
            className={cn(
              btn,
              "text-destructive hover:border-destructive/40 hover:bg-destructive/5",
            )}
          >
            <ThumbsDown className="size-4" aria-hidden="true" />
            Customer declined
          </button>
        ) : null}
        {pending ? (
          <Loader2
            className="size-4 animate-spin self-center text-muted-foreground"
            aria-label="Saving"
          />
        ) : null}
      </div>
      <Problem>{error}</Problem>
      {confirmDialog}
    </div>
  );
}

/* ---------------------------------------------------------- into order */

export function ConvertToOrder({
  id,
  total,
  address,
  district,
  editHref,
}: {
  id: string;
  /** Formatted, for the dialog text. */
  total: string;
  address: string;
  /** Best guess from the customer's details, if it's a district name. */
  district: string;
  /** The quotation's editor, while it can still be changed to match the PO. */
  editHref: string | null;
}) {
  const [open, setOpen] = useState<"po" | "plain" | null>(null);
  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => setOpen("po")}
        className={cn(primary, "w-full")}
      >
        <ClipboardCheck className="size-4" aria-hidden="true" />
        Receive PO
      </button>
      <button
        type="button"
        onClick={() => setOpen("plain")}
        className={cn(btn, "w-full")}
      >
        <ShoppingBag className="size-4" aria-hidden="true" />
        Order without a PO
      </button>
      {open ? (
        <ConvertDialog
          id={id}
          total={total}
          address={address}
          district={district}
          editHref={editHref}
          withPo={open === "po"}
          onClose={() => setOpen(null)}
        />
      ) : null}
    </div>
  );
}

function ConvertDialog({
  id,
  total,
  address,
  district,
  editHref,
  withPo,
  onClose,
}: {
  id: string;
  total: string;
  address: string;
  district: string;
  editHref: string | null;
  withPo: boolean;
  onClose: () => void;
}) {
  const uid = useId();
  const upload = usePoFile();
  const [state, action, converting] = useActionState<
    QuotationSaveState,
    FormData
  >(answered(convertQuotationToOrder), {});
  const pending = converting || Boolean(upload.status);
  const errors = state.fieldErrors ?? {};
  const [chosenDistrict, setChosenDistrict] = useState(
    (districts as readonly string[]).includes(district) ? district : "",
  );
  const suggestedZone =
    deliveryAreas.find((a) => a.district === chosenDistrict)?.id ??
    "rest-of-country";
  const [zone, setZone] = useState<string | null>(null);
  return (
    <Dialog
      title={withPo ? "Receive purchase order" : "Order without a PO"}
      description={`Creates a confirmed sales order for ${total}, at the quoted prices. The customer gets an email if they have one.`}
      onClose={onClose}
    >
      <form
        noValidate
        onSubmit={async (e) => {
          e.preventDefault();
          if (pending) return;
          const data = new FormData(e.currentTarget);
          if (await upload.addTo(data)) startTransition(() => action(data));
        }}
        className="space-y-4"
      >
        <input type="hidden" name="id" value={id} />
        {withPo ? (
          <>
            <input type="hidden" name="withPo" value="1" />
            <p className="rounded-lg border border-amber-500/30 bg-amber-50 px-3 py-2 text-sm text-amber-900">
              Check the PO against this quotation first: same items, quantities
              and total ({total}).
              {editHref ? (
                <>
                  {" "}
                  If they changed something,{" "}
                  <Link
                    href={editHref}
                    className="font-semibold underline underline-offset-2"
                  >
                    edit the quotation
                  </Link>{" "}
                  to match, then receive the PO.
                </>
              ) : null}
            </p>
            <PoFields uid={uid} errors={errors} upload={upload} />
          </>
        ) : null}
        <AreaField
          id={`${uid}-address`}
          label="Delivery address"
          error={errors.address}
          name="address"
          rows={2}
          maxLength={300}
          defaultValue={address}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            id={`${uid}-area`}
            label="Area (optional)"
            error={errors.area}
            name="area"
            maxLength={80}
            placeholder="e.g. Agrabad"
          />
          <SelectField
            id={`${uid}-district`}
            label="District"
            error={errors.district}
            name="district"
            value={chosenDistrict}
            onText={setChosenDistrict}
          >
            <option value="" disabled>
              Choose…
            </option>
            {districts.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </SelectField>
        </div>
        <SelectField
          id={`${uid}-zone`}
          label="Delivery area"
          error={errors.zone}
          hint="The delivery charge on the order stays as quoted."
          name="zone"
          value={zone ?? suggestedZone}
          onText={setZone}
        >
          {deliveryAreas.map((a) => (
            <option key={a.id} value={a.id}>
              {a.label}
            </option>
          ))}
        </SelectField>
        <Problem>{Object.keys(errors).length ? null : state.error}</Problem>
        <DialogButtons onClose={onClose} pending={pending} icon={ShoppingBag}>
          {withPo ? "Save PO and create order" : "Create order"}
        </DialogButtons>
      </form>
    </Dialog>
  );
}

/* ------------------------------------------------------- copy / delete */

export function CopyAndDelete({
  id,
  number,
  canDelete,
}: {
  id: string;
  number: string;
  /** Admins, and only when it hasn't become an order. */
  canDelete: boolean;
}) {
  const copy = useRun();
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <CopyButton copy={copy} onCopy={() => duplicateQuotation(id)} />
        {canDelete ? (
          <DeleteRecord
            title="Delete quotation"
            onDelete={() => deleteQuotation(id)}
          >
            Delete quotation <span className="font-mono">{number}</span> and its
            history? The customer&apos;s link stops working. This can&apos;t be
            undone.
          </DeleteRecord>
        ) : null}
      </div>
      <Problem>{copy.error}</Problem>
    </div>
  );
}
