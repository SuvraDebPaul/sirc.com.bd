// src/components/admin/invoice-actions.tsx
// Client controls on an invoice's page: share it (email with PDF, WhatsApp, link, PDF),
// mark it sent, copy, void and delete it (admins).
"use client";

import {
  Ban,
  Check,
  CopyPlus,
  Download,
  Link2,
  Loader2,
  Mail,
  Send,
  Trash2,
} from "lucide-react";
import { useId, useState, useTransition } from "react";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import {
  deleteInvoice,
  duplicateInvoice,
  markInvoiceSent,
  sendInvoiceEmail,
  voidInvoice,
} from "@/lib/admin/invoice-actions";
import { cn } from "@/lib/utils";
import { useConfirm } from "./confirm-dialog";
import { DeleteDialog, Field } from "./content-form-parts";
import { Dialog } from "./dialog";
import { area, btn, primary } from "./styles";

function ErrorLine({ error }: { error?: string | null }) {
  return error ? (
    <p role="alert" className="text-sm text-destructive">
      {error}
    </p>
  ) : null;
}

export function InvoiceShareTools({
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
          const res = await markInvoiceSent(id);
          setError(res.error ?? null);
        })
      : undefined;

  const emailHint = !email
    ? "Add an email address to the invoice to send it by email."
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
            Handed it over or printed it?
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
      title="Email the invoice"
      description={
        <>
          To <span className="font-medium text-foreground">{email}</span>, with
          the PDF attached.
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
            placeholder="e.g. Please arrange the payment by the due date…"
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
                const res = await sendInvoiceEmail(id, message);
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
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [deleting, setDeleting] = useState(false);
  const [confirm, confirmDialog] = useConfirm();
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const res = await duplicateInvoice(id);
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
        {canVoid ? (
          <button
            type="button"
            disabled={pending}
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
                start(async () => {
                  const res = await voidInvoice(id);
                  setError(res.error ?? null);
                });
            }}
            className={btn}
          >
            <Ban className="size-4" aria-hidden="true" />
            Void
          </button>
        ) : null}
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
      {confirmDialog}
      {deleting ? (
        <DeleteDialog
          title="Delete invoice"
          onClose={() => setDeleting(false)}
          onDelete={() => deleteInvoice(id)}
        >
          <p className="text-sm">
            Delete invoice <span className="font-mono">{number}</span> and its
            history? Its number won&apos;t be used again: voiding keeps a record
            instead. This can&apos;t be undone.
          </p>
        </DeleteDialog>
      ) : null}
    </div>
  );
}
