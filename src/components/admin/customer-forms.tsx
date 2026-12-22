// src/components/admin/customer-forms.tsx
// Client forms on the customer pages: customer details, contact persons, the follow-up
// reminder, and the "Add customer" dialog.
"use client";

import {
  BellRing,
  Check,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  UserPlus,
} from "lucide-react";
import {
  startTransition,
  useActionState,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import {
  type CustomerFormState,
  completeFollowUp,
  createCustomer,
  deleteContact,
  saveContact,
  setFollowUp,
  updateCustomer,
} from "@/lib/admin/customer-actions";
import { formatPhone } from "@/lib/admin/format";
import { paymentTermOptions } from "@/lib/admin/labels";
import { type QuoteContact, salutations } from "@/lib/quotations/contacts";
import { cn } from "@/lib/utils";
import { DeleteDialog, Field } from "./content-form-parts";
import { Dialog } from "./dialog";
import { area, btn, input, primary } from "./styles";

export type CustomerDetails = {
  type: "BUSINESS" | "INDIVIDUAL";
  phone: string;
  name: string;
  designation: string | null;
  company: string | null;
  email: string | null;
  workPhone: string | null;
  website: string | null;
  taxId: string | null;
  city: string | null;
  address: string | null;
  shippingAddress: string | null;
  paymentTermDays: number;
  remarks: string | null;
};

/** Same choices as on invoices: days, or -1 / -2 for the end of this / next month. */
const termOptions = paymentTermOptions;

function DetailFields({
  values,
  errors,
  quick,
}: {
  values?: CustomerDetails;
  errors: Record<string, string>;
  /** The "Add customer" dialog: the basics only. */
  quick?: boolean;
}) {
  const uid = useId();
  const id = (n: string) => `${uid}-${n}`;
  const [type, setType] = useState(values?.type ?? "BUSINESS");
  const business = type === "BUSINESS";
  const text = (
    name: keyof CustomerDetails,
    label: string,
    opts: {
      max: number;
      hint?: string;
      placeholder?: string;
      type?: string;
      required?: boolean;
      wide?: boolean;
    },
  ) => (
    <div className={cn(opts.wide && "sm:col-span-2")}>
      <Field id={id(name)} label={label} error={errors[name]} hint={opts.hint}>
        <input
          id={id(name)}
          name={name}
          type={opts.type ?? "text"}
          required={opts.required}
          maxLength={opts.max}
          placeholder={opts.placeholder}
          defaultValue={(values?.[name] as string | null | undefined) ?? ""}
          aria-invalid={Boolean(errors[name])}
          className={input}
        />
      </Field>
    </div>
  );
  const box = (
    name: keyof CustomerDetails,
    label: string,
    max: number,
    hint?: string,
  ) => (
    <Field id={id(name)} label={label} error={errors[name]} hint={hint}>
      <textarea
        id={id(name)}
        name={name}
        rows={3}
        maxLength={max}
        defaultValue={(values?.[name] as string | null | undefined) ?? ""}
        aria-invalid={Boolean(errors[name])}
        className={area}
      />
    </Field>
  );
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <fieldset className="sm:col-span-2">
        <legend className="mb-1.5 text-sm font-medium">Customer type</legend>
        <div className="flex gap-4 text-sm">
          {(
            [
              ["BUSINESS", "Business"],
              ["INDIVIDUAL", "Individual"],
            ] as const
          ).map(([v, label]) => (
            <label key={v} className="inline-flex items-center gap-2">
              <input
                type="radio"
                name="type"
                value={v}
                checked={type === v}
                onChange={() => setType(v)}
                className="size-4 accent-primary"
              />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      {business
        ? text("company", "Company name", {
            max: 120,
            required: true,
            wide: true,
            hint: "Printed on quotations and invoices.",
          })
        : null}
      {text("name", business ? "Primary contact" : "Name", {
        max: 80,
        required: true,
        placeholder: business ? "e.g. Dr. Rahim Uddin" : undefined,
      })}
      {business
        ? text("designation", "Designation", {
            max: 80,
            placeholder: "e.g. Lab In-charge",
          })
        : null}
      {text("phone", "Mobile number", {
        max: 30,
        type: "tel",
        required: true,
        placeholder: "01712-345678",
        hint: quick
          ? undefined
          : "Orders and requests from this number come here.",
      })}
      {text("email", "Email", { max: 120, type: "email" })}
      {quick ? null : (
        <>
          {text("workPhone", "Work phone", {
            max: 30,
            type: "tel",
            placeholder: "e.g. 02-9661920 ext 210",
          })}
          {business
            ? text("website", "Website", {
                max: 120,
                placeholder: "e.g. www.example.com",
              })
            : null}
          {business
            ? text("taxId", "Company ID (BIN / TIN)", { max: 40 })
            : null}
        </>
      )}
      {text("city", "City or district", { max: 60 })}
      <div className="sm:col-span-2">
        {box(
          "address",
          "Billing address",
          300,
          "One line per row, as it should print on quotations and invoices.",
        )}
      </div>
      {quick ? null : (
        <>
          <div className="sm:col-span-2">
            {box(
              "shippingAddress",
              "Delivery address",
              300,
              "Only when goods go somewhere else.",
            )}
          </div>
          <Field
            id={id("paymentTermDays")}
            label="Payment terms"
            error={errors.paymentTermDays}
            hint="Sets the due date on invoices."
          >
            <select
              id={id("paymentTermDays")}
              name="paymentTermDays"
              defaultValue={String(values?.paymentTermDays ?? 0)}
              className={input}
            >
              {termOptions.map(([d, label]) => (
                <option key={d} value={d}>
                  {label}
                </option>
              ))}
              {values &&
              !termOptions.some(([d]) => d === values.paymentTermDays) ? (
                <option value={values.paymentTermDays}>
                  Net {values.paymentTermDays}
                </option>
              ) : null}
            </select>
          </Field>
          <div className="sm:col-span-2">
            {box("remarks", "Remarks (internal)", 2000, "Never printed.")}
          </div>
        </>
      )}
    </div>
  );
}

export function CustomerDetailsForm({
  id,
  values,
}: {
  id: string;
  values: CustomerDetails;
}) {
  const [state, action, pending] = useActionState<CustomerFormState, FormData>(
    updateCustomer,
    {},
  );
  const [dirty, setDirty] = useState(false);
  const [last, setLast] = useState(state);
  if (state !== last) {
    setLast(state);
    if (state.ok) setDirty(false);
  }
  return (
    <form action={action} onChange={() => setDirty(true)} className="space-y-4">
      <input type="hidden" name="id" value={id} />
      <DetailFields values={values} errors={state.fieldErrors ?? {}} />
      <div className="flex items-center justify-end gap-3">
        {state.error ? (
          <p role="alert" className="mr-auto text-sm text-destructive">
            {state.error}
          </p>
        ) : state.ok && !dirty ? (
          <output className="mr-auto inline-flex items-center gap-1.5 text-sm text-emerald-700">
            <Check className="size-4" aria-hidden="true" />
            Saved
          </output>
        ) : null}
        <button type="submit" disabled={pending || !dirty} className={btn}>
          {pending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : null}
          Save details
        </button>
      </div>
    </form>
  );
}

/* ------------------------------------------------------- contact persons */

export type ContactPerson = {
  id: string;
  salutation: string | null;
  name: string;
  designation: string | null;
  department: string | null;
  phone: string | null;
  email: string | null;
};

export function ContactPersons({
  customerId,
  contacts,
  canDelete,
}: {
  customerId: string;
  contacts: ContactPerson[];
  canDelete: boolean;
}) {
  const [editing, setEditing] = useState<ContactPerson | "new" | null>(null);
  const [removing, setRemoving] = useState<ContactPerson | null>(null);
  return (
    <div className="space-y-3">
      {contacts.length ? (
        <ul className="-my-2 divide-y">
          {contacts.map((c) => (
            <li key={c.id} className="flex items-start gap-3 py-2.5">
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-medium">
                  {[c.salutation, c.name].filter(Boolean).join(" ")}
                </p>
                {c.designation || c.department ? (
                  <p className="text-xs text-muted-foreground">
                    {[c.designation, c.department].filter(Boolean).join(", ")}
                  </p>
                ) : null}
                <p className="mt-0.5 flex flex-wrap gap-x-3 text-xs">
                  {c.phone ? (
                    <a
                      href={`tel:${c.phone}`}
                      className="text-primary hover:underline"
                    >
                      {formatPhone(c.phone)}
                    </a>
                  ) : null}
                  {c.email ? (
                    <a
                      href={`mailto:${c.email}`}
                      className="break-all text-primary hover:underline"
                    >
                      {c.email}
                    </a>
                  ) : null}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditing(c)}
                aria-label={`Edit ${c.name}`}
                className="grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <Pencil className="size-3.5" aria-hidden="true" />
              </button>
              {canDelete ? (
                <button
                  type="button"
                  onClick={() => setRemoving(c)}
                  aria-label={`Remove ${c.name}`}
                  className="grid size-8 shrink-0 place-items-center rounded-md text-muted-foreground hover:bg-destructive/5 hover:text-destructive"
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">
          Other people you deal with here: purchase, accounts, the lab.
        </p>
      )}
      <button type="button" onClick={() => setEditing("new")} className={btn}>
        <UserPlus className="size-4" aria-hidden="true" />
        Add contact person
      </button>
      {editing ? (
        <ContactDialog
          customerId={customerId}
          contact={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
        />
      ) : null}
      {removing ? (
        <DeleteDialog
          title="Remove contact"
          onClose={() => setRemoving(null)}
          onDelete={async () => {
            const res = await deleteContact(customerId, removing.id);
            if (!res.error) setRemoving(null);
            return res;
          }}
        >
          <p className="text-sm">
            Remove <strong>{removing.name}</strong> from this customer? Past
            quotations keep the name they were sent to.
          </p>
        </DeleteDialog>
      ) : null}
    </div>
  );
}

export function ContactDialog({
  customerId,
  contact,
  start,
  onSaved,
  onClose,
}: {
  customerId: string;
  contact: ContactPerson | null;
  /** What to fill in for a new contact. */
  start?: Partial<ContactPerson>;
  onSaved?: (contact: QuoteContact) => void;
  onClose: () => void;
}) {
  const [state, action, pending] = useActionState<CustomerFormState, FormData>(
    async (prev, data) => {
      const res = await saveContact(prev, data);
      if (res.ok) {
        if (res.contact) onSaved?.(res.contact);
        onClose();
      }
      return res;
    },
    {},
  );
  const from = contact ?? start;
  const uid = useId();
  const id = (n: string) => `${uid}-${n}`;
  const errors = state.fieldErrors ?? {};
  const field = (
    name: keyof ContactPerson,
    label: string,
    max: number,
    extra: { type?: string; required?: boolean; placeholder?: string } = {},
  ) => (
    <Field id={id(name)} label={label} error={errors[name]}>
      <input
        id={id(name)}
        name={name}
        type={extra.type ?? "text"}
        required={extra.required}
        maxLength={max}
        placeholder={extra.placeholder}
        defaultValue={from?.[name] ?? ""}
        aria-invalid={Boolean(errors[name])}
        className={input}
      />
    </Field>
  );
  return (
    <Dialog
      title={contact ? "Edit contact person" : "Add contact person"}
      onClose={onClose}
    >
      <form
        // Not action={…}: that would empty the boxes when something needs fixing
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          startTransition(() => action(data));
        }}
        className="space-y-5"
      >
        <input type="hidden" name="customerId" value={customerId} />
        <input type="hidden" name="contactId" value={contact?.id ?? ""} />
        <div className="grid gap-4 sm:grid-cols-[7rem_minmax(0,1fr)]">
          <Field id={id("salutation")} label="Title" error={errors.salutation}>
            <input
              id={id("salutation")}
              name="salutation"
              maxLength={12}
              list={id("salutations")}
              defaultValue={from?.salutation ?? ""}
              className={input}
            />
            <datalist id={id("salutations")}>
              {salutations.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </Field>
          {field("name", "Name", 80, { required: true })}
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {field("designation", "Designation", 80, {
            placeholder: "e.g. Purchase Officer",
          })}
          {field("department", "Department", 80, {
            placeholder: "e.g. Civil Engineering",
          })}
          {field("phone", "Mobile number", 30, {
            type: "tel",
            placeholder: "01712-345678",
          })}
          {field("email", "Email", 120, { type: "email" })}
        </div>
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
              <Check className="size-4" aria-hidden="true" />
            )}
            {contact ? "Save contact" : "Add contact"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

/** Today in Bangladesh as YYYY-MM-DD, for the date picker's default and minimum. */
const todayDhaka = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(
    new Date(),
  );

export function FollowUpPanel({
  id,
  date,
  note,
  dueLabel,
  overdue,
}: {
  id: string;
  /** YYYY-MM-DD, or null when nothing is planned. */
  date: string | null;
  note: string | null;
  /** "Today", "Overdue since 3 Dec", "12 Dec 2026". */
  dueLabel: string | null;
  overdue: boolean;
}) {
  const [editing, setEditing] = useState(!date);
  const [saveState, save, saving] = useActionState<CustomerFormState, FormData>(
    setFollowUp,
    {},
  );
  const [doneState, done, finishing] = useActionState<
    CustomerFormState,
    FormData
  >(completeFollowUp, {});
  const uid = useId();

  // Back to the summary once a date is saved; back to the form once it's done
  const [lastSave, setLastSave] = useState(saveState);
  if (saveState !== lastSave) {
    setLastSave(saveState);
    if (saveState.ok) setEditing(false);
  }
  const [lastDone, setLastDone] = useState(doneState);
  if (doneState !== lastDone) {
    setLastDone(doneState);
    if (doneState.ok) setEditing(true);
  }

  if (date && !editing) {
    return (
      <div className="space-y-4">
        <div
          className={cn(
            "flex items-start gap-3 rounded-xl border px-4 py-3",
            overdue
              ? "border-red-600/20 bg-red-50/70 text-red-900"
              : "border-amber-500/30 bg-amber-50/60 text-amber-900",
          )}
        >
          <BellRing className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <div className="min-w-0 text-sm">
            <p className="font-semibold">{dueLabel}</p>
            {note ? <p className="mt-0.5 whitespace-pre-wrap">{note}</p> : null}
          </div>
        </div>
        <form action={done} className="space-y-2">
          <input type="hidden" name="id" value={id} />
          <label htmlFor={`${uid}-outcome`} className="sr-only">
            What happened
          </label>
          <input
            id={`${uid}-outcome`}
            name="outcome"
            maxLength={500}
            placeholder="What happened? (optional, goes on the timeline)"
            className={input}
          />
          {doneState.error ? (
            <p role="alert" className="text-sm text-destructive">
              {doneState.error}
            </p>
          ) : null}
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(true)}
              className={btn}
            >
              Change date
            </button>
            <button type="submit" disabled={finishing} className={primary}>
              {finishing ? (
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              ) : (
                <Check className="size-4" aria-hidden="true" />
              )}
              Mark as done
            </button>
          </div>
        </form>
      </div>
    );
  }

  const errors = saveState.fieldErrors ?? {};
  return (
    <form action={save} className="space-y-3">
      <input type="hidden" name="id" value={id} />
      <div className="grid gap-3 sm:grid-cols-[11rem_minmax(0,1fr)]">
        <Field id={`${uid}-date`} label="Follow up on" error={errors.date}>
          <input
            id={`${uid}-date`}
            name="date"
            type="date"
            required
            min={todayDhaka()}
            defaultValue={date ?? ""}
            aria-invalid={Boolean(errors.date)}
            className={input}
          />
        </Field>
        <Field id={`${uid}-note`} label="About" error={errors.note}>
          <input
            id={`${uid}-note`}
            name="note"
            maxLength={300}
            defaultValue={note ?? ""}
            placeholder="e.g. Ask if the quotation was approved"
            className={input}
          />
        </Field>
      </div>
      {saveState.error && !Object.keys(errors).length ? (
        <p role="alert" className="text-sm text-destructive">
          {saveState.error}
        </p>
      ) : null}
      <div className="flex justify-end gap-2">
        {date ? (
          <button
            type="button"
            onClick={() => setEditing(false)}
            className={btn}
          >
            Cancel
          </button>
        ) : null}
        <button type="submit" disabled={saving} className={primary}>
          {saving ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <BellRing className="size-4" aria-hidden="true" />
          )}
          {date ? "Save reminder" : "Set reminder"}
        </button>
      </div>
    </form>
  );
}

export function NewCustomerButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={primary}>
        <Plus className="size-4" aria-hidden="true" />
        Add customer
      </button>
      {open ? <NewCustomerDialog onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function NewCustomerDialog({ onClose }: { onClose: () => void }) {
  const [state, action, pending] = useActionState<CustomerFormState, FormData>(
    createCustomer,
    {},
  );
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.fieldErrors)
      formRef.current
        ?.querySelector<HTMLElement>("[aria-invalid=true]")
        ?.focus();
  }, [state]);
  return (
    <Dialog
      title="Add customer"
      description="For someone who called or visited. If the number is already on file, you'll go to that customer instead."
      onClose={onClose}
    >
      <form ref={formRef} action={action} className="space-y-5">
        <DetailFields errors={state.fieldErrors ?? {}} quick />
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
              <UserPlus className="size-4" aria-hidden="true" />
            )}
            Add customer
          </button>
        </div>
      </form>
    </Dialog>
  );
}
