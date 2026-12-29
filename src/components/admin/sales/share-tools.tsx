// src/components/admin/sales/share-tools.tsx
// Sending a quotation or invoice to the customer: by email with the PDF, on WhatsApp, as a
// link, or marked as sent when it went another way.
"use client";

import { Check, Download, Link2, Mail, Send } from "lucide-react";
import { type ReactNode, useId, useState } from "react";
import { BusyIcon } from "@/components/admin/shared/busy-icon";
import { Dialog, DialogButtons } from "@/components/admin/shared/dialog";
import { AreaField } from "@/components/admin/shared/forms/fields";
import { Problem } from "@/components/admin/shared/problem";
import { btn, primary } from "@/components/admin/shared/styles";
import { useRun } from "@/components/admin/shared/use-run";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { cn } from "@/lib/utils";

type Result = Promise<{ error?: string }>;

export type ShareProps = {
  id: string;
  draft: boolean;
  email: string | null;
  mailReady: boolean;
  link: string;
  pdfHref: string;
  whatsappHref: string;
};

type Words = {
  /** "quotation" or "invoice". */
  word: string;
  /** Beside "Mark as sent". */
  sentHint: string;
  /** What comes with the email, after the address. */
  mailNote: ReactNode;
  mailExample: string;
  onSent: (id: string) => Result;
  onEmail: (id: string, message: string) => Result;
};

export function ShareTools({
  id,
  draft,
  email,
  mailReady,
  link,
  pdfHref,
  whatsappHref,
  ...words
}: ShareProps & Words) {
  const [emailOpen, setEmailOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const { run, pending, error } = useRun();
  const markSent = draft ? () => run(() => words.onSent(id)) : undefined;
  const emailHint = !email
    ? `Add an email address to the ${words.word} to send it by email.`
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
          <p className="text-xs text-muted-foreground">{words.sentHint}</p>
          <button
            type="button"
            disabled={pending}
            onClick={markSent}
            className={cn(btn, "shrink-0")}
          >
            <BusyIcon busy={pending} icon={Send} />
            Mark as sent
          </button>
        </div>
      ) : null}
      <Problem>{error}</Problem>
      {emailOpen && email ? (
        <EmailDialog
          id={id}
          email={email}
          {...words}
          onClose={() => setEmailOpen(false)}
        />
      ) : null}
    </div>
  );
}

function EmailDialog({
  id,
  email,
  word,
  mailNote,
  mailExample,
  onEmail,
  onClose,
}: Words & { id: string; email: string; onClose: () => void }) {
  const uid = useId();
  const [message, setMessage] = useState("");
  const { run, pending, error } = useRun();
  return (
    <Dialog
      title={`Email the ${word}`}
      description={
        <>
          To <span className="font-medium text-foreground">{email}</span>,{" "}
          {mailNote}
        </>
      }
      onClose={onClose}
    >
      <div className="space-y-4">
        <AreaField
          id={`${uid}-msg`}
          label="Message (optional)"
          hint="Leave empty for the standard thank-you line."
          rows={4}
          maxLength={2000}
          value={message}
          onText={setMessage}
          placeholder={mailExample}
        />
        <Problem>{error}</Problem>
        <DialogButtons
          onClose={onClose}
          pending={pending}
          icon={Send}
          onClick={() => run(() => onEmail(id, message), onClose)}
        >
          {pending ? "Sending…" : "Send email"}
        </DialogButtons>
      </div>
    </Dialog>
  );
}
