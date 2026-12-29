// src/components/admin/purchases/supplier-form.tsx
// A supplier's details: who they are, who to talk to, their currency, payment terms and
// bank details. The same form is a page and the "New supplier" dialog on a purchase.
"use client";

import { Trash2 } from "lucide-react";
import { startTransition, useActionState, useId, useState } from "react";
import { DeleteRecord } from "@/components/admin/shared/delete-record";
import { Dialog, DialogButtons } from "@/components/admin/shared/dialog";
import {
  AreaField,
  Field,
  SelectField,
  TextField,
} from "@/components/admin/shared/forms/fields";
import { FormSection } from "@/components/admin/shared/forms/form-section";
import {
  RecordForm,
  useRecordForm,
} from "@/components/admin/shared/forms/record-form";
import { TermSelect } from "@/components/admin/shared/forms/term-select";
import { lineAction } from "@/components/admin/shared/lists/list-line";
import { btn, input } from "@/components/admin/shared/styles";
import {
  deleteSupplier,
  type SupplierSaveState,
  saveSupplier,
} from "@/lib/admin/purchases/supplier-actions";
import { answered } from "@/lib/forms/answered";
import { type PaymentTerm, paymentTermName } from "@/lib/invoices/terms";
import {
  blankSupplier,
  type SupplierFormValues,
  type SupplierHit,
  type SupplierPerson,
} from "@/lib/purchases/form";
import { currencies } from "@/lib/purchases/money";
import { cn } from "@/lib/utils";

const blankPerson: SupplierPerson = {
  name: "",
  designation: "",
  phone: "",
  email: "",
};

function SupplierFields({
  v,
  terms = [],
  set,
  errors,
  quick,
}: {
  v: SupplierFormValues;
  /** Payment terms to pick from (not in the dialog). */
  terms?: PaymentTerm[];
  set: (patch: Partial<SupplierFormValues>) => void;
  errors: Record<string, string>;
  /** The dialog: the basics only. */
  quick?: boolean;
}) {
  const uid = useId();
  const id = (n: string) => `${uid}-${n}`;
  const text = (
    name: "name" | "country" | "email" | "phone" | "website" | "taxId",
    label: string,
    max: number,
    extra: { placeholder?: string; type?: string; hint?: string } = {},
  ) => (
    <TextField
      id={id(name)}
      label={label}
      error={errors[name]}
      hint={extra.hint}
      type={extra.type}
      value={v[name]}
      maxLength={max}
      autoComplete="off"
      placeholder={extra.placeholder}
      onText={(text) => set({ [name]: text })}
    />
  );
  const people = v.contacts.length || !quick ? v.contacts : [blankPerson];
  const setPerson = (i: number, patch: Partial<SupplierPerson>) =>
    set({
      contacts: people.map((p, k) => (k === i ? { ...p, ...patch } : p)),
    });
  const person = (p: SupplierPerson, i: number) => (
    <li key={i} className={quick ? undefined : "p-5"}>
      {quick ? null : (
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-heading text-sm font-semibold tabular-nums">
            {i ? `Contact ${i + 1}` : "Main contact"}
          </h3>
          <button
            type="button"
            aria-label={`Remove contact ${i + 1}`}
            title="Remove"
            onClick={() => set({ contacts: people.filter((_, k) => k !== i) })}
            className={cn(
              lineAction,
              "-my-2 -mr-2 hover:bg-destructive/5 hover:text-destructive",
            )}
          >
            <Trash2 className="size-4" aria-hidden="true" />
          </button>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {(
          [
            ["name", "Name", 80],
            ["designation", "Designation", 80],
            ["phone", "Phone or WhatsApp", 40],
            ["email", "Email", 120],
          ] as const
        ).map(([key, label, max]) => (
          <label
            key={key}
            className="grid gap-1 text-[13px] text-muted-foreground"
          >
            {label}
            <input
              value={p[key]}
              maxLength={max}
              autoComplete="off"
              placeholder={key === "name" ? "e.g. Ms. Li Na" : undefined}
              onChange={(e) => setPerson(i, { [key]: e.target.value })}
              className={cn(input, "text-foreground")}
            />
          </label>
        ))}
      </div>
    </li>
  );
  const basics = (
    <div className="grid gap-4 sm:grid-cols-2">
      <fieldset className="sm:col-span-2">
        <legend className="mb-1.5 text-sm font-medium">Supplier type</legend>
        <div className="grid gap-3 text-sm sm:grid-cols-2">
          {(
            [
              ["LOCAL", "Local", "In Bangladesh, paid in taka"],
              ["IMPORT", "Import", "Abroad, usually in another currency"],
            ] as const
          ).map(([kind, label, note]) => (
            <label
              key={kind}
              className={cn(
                "flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 transition-colors hover:border-foreground/25",
                v.kind === kind && "border-primary/50 bg-primary/[0.04]",
              )}
            >
              <input
                type="radio"
                name={id("kind")}
                checked={v.kind === kind}
                onChange={() =>
                  set(
                    kind === "LOCAL"
                      ? { kind, country: "Bangladesh", currency: "BDT" }
                      : {
                          kind,
                          country: v.country === "Bangladesh" ? "" : v.country,
                          currency: v.currency === "BDT" ? "USD" : v.currency,
                        },
                  )
                }
                className="size-4 shrink-0 accent-primary"
              />
              <span>
                <span className="block font-medium">{label}</span>
                <span className="block text-[13px] text-muted-foreground">
                  {note}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="sm:col-span-2">
        {text("name", "Supplier name", 120, {
          hint: "Printed on purchase orders.",
        })}
      </div>
      {text("country", "Country", 60, { placeholder: "e.g. China" })}
      <SelectField
        id={id("currency")}
        label="They invoice in"
        error={errors.currency}
        hint="New purchases start in this currency."
        value={v.currency}
        onText={(text) => set({ currency: text })}
      >
        {currencies.map(([code, name]) => (
          <option key={code} value={code}>
            {code} ({name})
          </option>
        ))}
      </SelectField>
      {text("phone", "Phone", 40)}
      {text("email", "Email", 120, { type: "email" })}
      <AreaField
        id={id("address")}
        label="Address"
        error={errors.address}
        hint="One line per row, as it should print."
        wide
        rows={3}
        maxLength={400}
        value={v.address}
        onText={(text) => set({ address: text })}
      />
    </div>
  );
  if (quick)
    return (
      <div className="space-y-4">
        {basics}
        <div className="space-y-1.5">
          <p className="text-sm font-medium">Contact person (optional)</p>
          <ul>{people.map(person)}</ul>
        </div>
      </div>
    );
  return (
    <>
      <FormSection title="Supplier">{basics}</FormSection>
      <FormSection
        title="Contact persons"
        description="The first one is the main contact on new purchase orders."
        actions={
          <button
            type="button"
            disabled={people.length >= 10}
            onClick={() => set({ contacts: [...people, blankPerson] })}
            className={btn}
          >
            Add contact
          </button>
        }
      >
        {people.length ? (
          <ul className="-m-5 divide-y divide-border/60">
            {people.map(person)}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">
            Nobody added yet. Their name goes on purchase orders as the person
            it&apos;s for.
          </p>
        )}
      </FormSection>
      <FormSection title="Payment and other details">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            id={id("terms")}
            label="Payment terms"
            hint="Sets the due date on their bills."
          >
            <TermSelect
              id={id("terms")}
              terms={terms}
              value={v.paymentTermDays}
              onChange={(paymentTermDays) => set({ paymentTermDays })}
            />
          </Field>
          {text("taxId", "BIN / tax number", 60)}
          {text("website", "Website", 120)}
          <AreaField
            id={id("bank")}
            label="Their bank details (internal)"
            error={errors.bankDetails}
            hint="Bank, branch, account number, SWIFT: for paying them. Never printed."
            wide
            rows={4}
            maxLength={600}
            value={v.bankDetails}
            onText={(text) => set({ bankDetails: text })}
          />
          <AreaField
            id={id("remarks")}
            label="Remarks (internal)"
            error={errors.remarks}
            wide
            rows={3}
            maxLength={2000}
            value={v.remarks}
            onText={(text) => set({ remarks: text })}
          />
          {v.id ? (
            <label className="flex items-start gap-2 text-sm sm:col-span-2">
              <input
                type="checkbox"
                checked={v.isActive}
                onChange={(e) => set({ isActive: e.target.checked })}
                className="mt-0.5 size-4 accent-primary"
              />
              <span>
                Offer this supplier on new purchases
                <span className="block text-xs text-muted-foreground">
                  Untick when you no longer buy from them. Their history stays.
                </span>
              </span>
            </label>
          ) : null}
        </div>
      </FormSection>
    </>
  );
}

export function SupplierForm({
  initial,
  terms,
}: {
  initial: SupplierFormValues;
  terms: PaymentTerm[];
}) {
  const form = useRecordForm(initial, saveSupplier);
  const { v } = form;

  const named = v.contacts.filter((p) => p.name.trim()).length;
  return (
    <RecordForm
      form={form}
      onSubmit={() => form.submit(v)}
      label={v.kind === "LOCAL" ? "Local supplier" : "Import supplier"}
      figure={v.name.trim() || "New supplier"}
      note={v.country}
      rows={[
        { label: "Invoices in", value: v.currency },
        {
          label: "Payment terms",
          value: paymentTermName(v.paymentTermDays, terms),
        },
        {
          label: "Contact persons",
          value: named || "None",
        },
        v.id &&
          !v.isActive && { label: "New purchases", value: "Switched off" },
      ]}
      save={{ label: v.id ? "Save changes" : "Add supplier" }}
    >
      <SupplierFields
        v={v}
        terms={terms}
        set={form.patch}
        errors={form.errors}
      />
    </RecordForm>
  );
}

/** "New supplier" while making a purchase. */
export function SupplierDialog({
  onSaved,
  onClose,
}: {
  onSaved: (s: SupplierHit) => void;
  onClose: () => void;
}) {
  const [v, setV] = useState(blankSupplier);
  const [state, action, pending] = useActionState(
    async (prev: SupplierSaveState, data: FormData) => {
      const res = await answered(saveSupplier)(prev, data);
      if (res.supplier) {
        onSaved(res.supplier);
        onClose();
      }
      return res;
    },
    {} as SupplierSaveState,
  );
  return (
    <Dialog
      title="New supplier"
      description="The basics to start with. Payment terms and bank details can be added on the supplier's page."
      onClose={onClose}
      className="w-[min(42rem,calc(100vw-2rem))]"
    >
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData();
          data.set("payload", JSON.stringify(v));
          data.set("stay", "1");
          startTransition(() => action(data));
        }}
        className="space-y-4"
      >
        <SupplierFields
          quick
          v={v}
          set={(patch) => setV((prev) => ({ ...prev, ...patch }))}
          errors={state.fieldErrors ?? {}}
        />
        <DialogButtons onClose={onClose} pending={pending} error={state.error}>
          Add supplier
        </DialogButtons>
      </form>
    </Dialog>
  );
}

export function DeleteSupplier({ id, name }: { id: string; name: string }) {
  return (
    <DeleteRecord title="Delete supplier" onDelete={() => deleteSupplier(id)}>
      Delete <span className="font-medium">{name}</span>, with their contacts
      and notes? This can&apos;t be undone.
    </DeleteRecord>
  );
}
