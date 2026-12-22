// src/components/admin/contact-fields.tsx
// On the quotation and invoice editors: which person at the customer it's for (picked from
// their contacts or added on the spot), and Kind Attention (picked or typed).
"use client";

import { Check, ChevronDown, UserPlus } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import {
  contactLabel,
  findContact,
  type QuoteContact,
  splitSalutation,
} from "@/lib/quotations/contacts";
import { cn } from "@/lib/utils";
import { Field } from "./content-form-parts";
import { ContactDialog } from "./customer-forms";
import { btn, input } from "./styles";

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

/** Any name can be typed; the button (or arrow down) lists everyone on file. */
export function AttentionInput({
  id,
  value,
  options,
  invalid,
  onChange,
}: {
  id: string;
  value: string;
  options: string[];
  invalid: boolean;
  onChange: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const boxRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = `${id}-options`;

  useEffect(() => {
    const close = (e: PointerEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);

  const show = () => {
    setActive(options.indexOf(value));
    setOpen(true);
  };
  const pick = (o: string) => {
    onChange(o);
    setOpen(false);
  };
  const showList = open && options.length > 0;

  return (
    <div ref={boxRef} className="relative">
      <input
        ref={inputRef}
        id={id}
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="none"
        aria-activedescendant={
          showList && active >= 0 ? `${listId}-${active}` : undefined
        }
        aria-invalid={invalid}
        autoComplete="off"
        maxLength={120}
        placeholder="e.g. Mr. Mahmudul Alam"
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(false);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            if (showList) setActive((a) => Math.min(a + 1, options.length - 1));
            else show();
          } else if (e.key === "ArrowUp" && showList) {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (e.key === "Enter" && showList) {
            e.preventDefault();
            if (options[active]) pick(options[active]);
          } else if (e.key === "Escape" || e.key === "Tab") setOpen(false);
        }}
        className={cn(input, options.length && "pr-10")}
      />
      {options.length ? (
        <button
          type="button"
          tabIndex={-1}
          aria-label="Show the customer's contacts"
          onClick={() => {
            if (open) setOpen(false);
            else show();
            inputRef.current?.focus();
          }}
          className="absolute inset-y-0 right-0 grid w-10 place-items-center text-muted-foreground hover:text-foreground"
        >
          <ChevronDown
            className={cn("size-4 transition-transform", open && "rotate-180")}
            aria-hidden="true"
          />
        </button>
      ) : null}
      {showList ? (
        <div
          id={listId}
          role="listbox"
          aria-label="Contacts"
          className="absolute inset-x-0 top-full z-30 mt-1.5 max-h-64 overflow-y-auto rounded-xl border bg-background p-1 shadow-xl"
        >
          {options.map((o, i) => (
            <button
              key={o}
              id={`${listId}-${i}`}
              type="button"
              role="option"
              tabIndex={-1}
              aria-selected={o === value}
              onMouseEnter={() => setActive(i)}
              // Keep focus in the box so typing can go on
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(o)}
              className={cn(
                "flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-sm",
                i === active && "bg-primary/[0.06]",
              )}
            >
              <span className="min-w-0 truncate">{o}</span>
              {o === value ? (
                <Check
                  className="size-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
              ) : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
