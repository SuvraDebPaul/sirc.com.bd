// src/components/admin/sales/contact-fields.tsx
// On the quotation and invoice editors: which person at the customer it's for (picked from
// their contacts or added on the spot).
"use client";

import { UserPlus } from "lucide-react";
import { useId, useState } from "react";
import { Field } from "@/components/admin/shared/forms/fields";
import { btn, input } from "@/components/admin/shared/styles";
import {
  contactLabel,
  findContact,
  type QuoteContact,
  splitSalutation,
} from "@/lib/quotations/contacts";
import { cn } from "@/lib/utils";
import { ContactDialog } from "./customer-forms";

/** Contact person for this document. The customer's own main contact doesn't change. */
export function ContactPicker({
  customerId,
  contacts,
  name,
  phone,
  email,
  word,
  onPick,
  onAdded,
}: {
  customerId: string;
  contacts: QuoteContact[];
  /** What's in the contact name, mobile and email boxes now. */
  name: string;
  phone: string;
  email: string;
  /** "quotation" or "invoice". */
  word: string;
  onPick: (c: QuoteContact) => void;
  /** A new contact person was saved on the customer. */
  onAdded: (c: QuoteContact) => void;
}) {
  const uid = useId();
  const [adding, setAdding] = useState<"blank" | "typed" | null>(null);
  const picked = findContact(contacts, name);
  const typed = !picked && name.trim().length > 1;
  const main = contacts[0];
  const [title, bare] = splitSalutation(name);
  const missing = picked
    ? [
        !picked.phone && phone === main?.phone
          ? "no mobile, so the main number is used"
          : null,
        !picked.email && !email ? "no email" : null,
      ].filter(Boolean)
    : [];

  return (
    <div className="space-y-2">
      <Field
        id={`${uid}-contact`}
        label={`Contact person for this ${word}`}
        hint={
          missing.length || typed
            ? undefined
            : "Fills in the name, mobile, email and Kind Attention below. The customer's main contact stays the same."
        }
      >
        <div className="flex flex-wrap gap-2 sm:flex-nowrap">
          <select
            id={`${uid}-contact`}
            value={picked?.id ?? ""}
            onChange={(e) => {
              const c = contacts.find((x) => x.id === e.target.value);
              if (c) onPick(c);
            }}
            className={cn(input, "min-w-0")}
          >
            {picked ? null : (
              <option value="" disabled>
                {typed ? `${name.trim()} (not saved)` : "Pick a person…"}
              </option>
            )}
            {contacts.map((c) => (
              <option key={c.id} value={c.id}>
                {[contactLabel(c), c.phone].filter(Boolean).join(" · ")}
                {c.id === "main" ? " (main contact)" : ""}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setAdding("blank")}
            className={cn(btn, "h-10 shrink-0")}
          >
            <UserPlus className="size-4" aria-hidden="true" />
            New contact
          </button>
        </div>
      </Field>
      {missing.length ? (
        <p className="text-xs text-amber-700">
          On file for {picked?.name}: {missing.join("; ")}. You can type it
          below for this {word}.
        </p>
      ) : null}
      {typed ? (
        <p className="text-xs text-amber-700">
          {name.trim()} isn&apos;t one of this customer&apos;s contacts yet.{" "}
          <button
            type="button"
            onClick={() => setAdding("typed")}
            className="font-semibold underline underline-offset-2"
          >
            Save as a contact
          </button>{" "}
          or leave it for this {word} only.
        </p>
      ) : null}
      {adding ? (
        <ContactDialog
          customerId={customerId}
          contact={null}
          start={
            adding === "typed"
              ? {
                  salutation: title,
                  name: bare,
                  // The boxes may still hold the main contact's details
                  phone: phone === main?.phone ? "" : phone,
                  email: email === main?.email ? "" : email,
                }
              : undefined
          }
          onSaved={onAdded}
          onClose={() => setAdding(null)}
        />
      ) : null}
    </div>
  );
}
