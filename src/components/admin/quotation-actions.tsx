// src/components/admin/quotation-actions.tsx
// Client controls on a quotation's page: share it (email with PDF, WhatsApp, link, PDF),
// record the customer's answer, turn it into an order, copy it, delete it (admins).
"use client";

import {
  Check,
  ClipboardCheck,
  CopyPlus,
  Download,
  Link2,
  Loader2,
  Mail,
  Send,
  ShoppingBag,
  ThumbsDown,
  ThumbsUp,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import {
  startTransition,
  useActionState,
  useId,
  useState,
  useTransition,
} from "react";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { deliveryAreas, districts } from "@/config/commerce";
import type { AdminActionState } from "@/lib/admin/actions";
import {
  convertQuotationToOrder,
  deleteQuotation,
  duplicateQuotation,
  markQuotationSent,
  type QuotationSaveState,
  sendQuotationEmail,
  setQuotationOutcome,
} from "@/lib/admin/quotation-actions";
import { cn } from "@/lib/utils";
import { useConfirm } from "./confirm-dialog";
import { DeleteDialog, Field } from "./content-form-parts";
import { Dialog } from "./dialog";
import { PoFields, usePoFile } from "./po-forms";
import { area, btn, input, primary } from "./styles";

function ErrorLine({ error }: { error?: string | null }) {
  return error ? (
    <p role="alert" className="text-sm text-destructive">
      {error}
    </p>
  ) : null;
}

/* ---------------------------------------------------------------- share */

export function ShareTools({
  id,
  draft,
  email,
  mailReady,
  link,
  pdfHref,
  whatsappHref,
}: {
  id: string;
  draft: boolean;
  email: string | null;
  mailReady: boolean;
  link: string;
  pdfHref: string;
  whatsappHref: string;
}) {
  const [emailOpen, setEmailOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const markSent = () =>
    draft
      ? start(async () => {
          const res = await markQuotationSent(id);
          setError(res.error ?? null);
        })
      : undefined;

  const emailHint = !email
    ? "Add an email address to the quotation to send it by email."
    : !mailReady
      ? "Email sending isn't set up on the server yet (see Settings)."
      : null;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={Boolean(emailHint)}
          title={emailHint ?? undefined}
          onClick={() => setEmailOpen(true)}
          className={cn(primary, "col-span-2")}
        >
          <Mail className="size-4" aria-hidden="true" />
          Email with PDF
        </button>
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          onClick={markSent}
          className={cn(btn, "col-span-2 h-10")}
        >
          <WhatsAppIcon className="size-4" aria-hidden="true" />
          Send on WhatsApp
        </a>
        <a href={pdfHref} className={cn(btn, "h-10 px-2 whitespace-nowrap")}>
          <Download className="size-4" aria-hidden="true" />
          Download PDF
        </a>
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(link);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
          className={cn(btn, "h-10 px-2 whitespace-nowrap")}
        >
          {copied ? (
            <Check className="size-4 text-emerald-600" aria-hidden="true" />
          ) : (
            <Link2 className="size-4" aria-hidden="true" />
          )}
          {copied ? "Copied" : "Copy link"}
        </button>
      </div>
      {emailHint ? (
        <p className="text-xs text-muted-foreground">{emailHint}</p>
      ) : null}
      {draft ? (
        <div className="flex items-center justify-between gap-3 border-t pt-3">
          <p className="text-xs text-muted-foreground">
            Shared it another way (printed, by hand)?
          </p>
          <button
            type="button"
            disabled={pending}
            onClick={markSent}
            className={cn(btn, "shrink-0")}
          >
            {pending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="size-4" aria-hidden="true" />
            )}
            Mark as sent
          </button>
        </div>
      ) : null}
      <ErrorLine error={error} />
      {emailOpen && email ? (
        <EmailDialog
          id={id}
          email={email}
          onClose={() => setEmailOpen(false)}
        />
      ) : null}
    </div>
  );
}

function EmailDialog({
  id,
  email,
  onClose,
}: {
  id: string;
  email: string;
  onClose: () => void;
}) {
  const uid = useId();
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <Dialog
      title="Email the quotation"
      description={
        <>
          To <span className="font-medium text-foreground">{email}</span>, with
          the PDF attached and a link to view and accept it online.
        </>
      }
      onClose={onClose}
    >
      <div className="space-y-4">
        <Field
          id={`${uid}-msg`}
          label="Message (optional)"
          hint="Leave empty for the standard thank-you line."
        >
          <textarea
            id={`${uid}-msg`}
            rows={4}
            maxLength={2000}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="e.g. As discussed on the phone, here is our best price…"
            className={area}
          />
        </Field>
        <ErrorLine error={error} />
        <div className="flex justify-end gap-3 border-t pt-4">
          <button type="button" onClick={onClose} className={btn}>
            Cancel
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const res = await sendQuotationEmail(id, message);
                if (res.error) setError(res.error);
                else onClose();
              })
            }
            className={primary}
          >
            {pending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="size-4" aria-hidden="true" />
            )}
            {pending ? "Sending…" : "Send email"}
          </button>
        </div>
      </div>
    </Dialog>
  );
}

/* -------------------------------------------------------------- outcome */

export function OutcomeButtons({
  id,
  status,
}: {
  id: string;
  status: "SENT" | "ACCEPTED" | "DECLINED";
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [confirm, confirmDialog] = useConfirm();
  const run = (outcome: "ACCEPTED" | "DECLINED") =>
    start(async () => {
      const res: AdminActionState = await setQuotationOutcome(id, outcome);
      setError(res.error ?? null);
    });
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {status !== "ACCEPTED" ? (
          <button
            type="button"
            disabled={pending}
            onClick={() => run("ACCEPTED")}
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
              if (ok) run("DECLINED");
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
      <ErrorLine error={error} />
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
  >(convertQuotationToOrder, {});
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
        <Field
          id={`${uid}-address`}
          label="Delivery address"
          error={errors.address}
        >
          <textarea
            id={`${uid}-address`}
            name="address"
            rows={2}
            maxLength={300}
            defaultValue={address}
            aria-invalid={Boolean(errors.address)}
            className={area}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id={`${uid}-area`} label="Area (optional)" error={errors.area}>
            <input
              id={`${uid}-area`}
              name="area"
              maxLength={80}
              placeholder="e.g. Agrabad"
              className={input}
            />
          </Field>
          <Field
            id={`${uid}-district`}
            label="District"
            error={errors.district}
          >
            <select
              id={`${uid}-district`}
              name="district"
              value={chosenDistrict}
              onChange={(e) => setChosenDistrict(e.target.value)}
              aria-invalid={Boolean(errors.district)}
              className={input}
            >
              <option value="" disabled>
                Choose…
              </option>
              {districts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field
          id={`${uid}-zone`}
          label="Delivery area"
          error={errors.zone}
          hint="The delivery charge on the order stays as quoted."
        >
          <select
            id={`${uid}-zone`}
            name="zone"
            value={zone ?? suggestedZone}
            onChange={(e) => setZone(e.target.value)}
            aria-invalid={Boolean(errors.zone)}
            className={input}
          >
            {deliveryAreas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label}
              </option>
            ))}
          </select>
        </Field>
        {state.error && !Object.keys(errors).length ? (
          <ErrorLine error={state.error} />
        ) : null}
        <div className="flex justify-end gap-3 border-t pt-4">
          <button type="button" onClick={onClose} className={btn}>
            Cancel
          </button>
          <button type="submit" disabled={pending} className={primary}>
            {pending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <ShoppingBag className="size-4" aria-hidden="true" />
            )}
            {withPo ? "Save PO and create order" : "Create order"}
          </button>
        </div>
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
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [deleting, setDeleting] = useState(false);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const res = await duplicateQuotation(id);
              setError(res?.error ?? null);
            })
          }
          className={btn}
        >
          {pending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <CopyPlus className="size-4" aria-hidden="true" />
          )}
          Make a copy
        </button>
        {canDelete ? (
          <button
            type="button"
            onClick={() => setDeleting(true)}
            className={cn(
              btn,
              "text-destructive hover:border-destructive/40 hover:bg-destructive/5",
            )}
          >
            <Trash2 className="size-4" aria-hidden="true" />
            Delete
          </button>
        ) : null}
      </div>
      <ErrorLine error={error} />
      {deleting ? (
        <DeleteDialog
          title="Delete quotation"
          onClose={() => setDeleting(false)}
          onDelete={() => deleteQuotation(id)}
        >
          <p className="text-sm">
            Delete quotation <span className="font-mono">{number}</span> and its
            history? The customer&apos;s link stops working. This can&apos;t be
            undone.
          </p>
        </DeleteDialog>
      ) : null}
    </div>
  );
}
