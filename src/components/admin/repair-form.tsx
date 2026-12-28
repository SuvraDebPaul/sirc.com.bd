// src/components/admin/repair-form.tsx
// Taking equipment in for repair: the customer once, then a block for each piece. Editing a
// job shows its one piece, with what was written at the later steps.
"use client";

import { Plus, Trash2 } from "lucide-react";
import {
  type ReactNode,
  startTransition,
  useActionState,
  useId,
  useState,
} from "react";
import type { DocSaveState } from "@/lib/admin/document-input";
import { saveRepair } from "@/lib/admin/repair-actions";
import { dhakaToday, formatDay } from "@/lib/quotations/dates";
import {
  emptyRepairItem,
  MAX_REPAIR_ITEMS,
  type RepairFormValues,
  type RepairItemValues,
} from "@/lib/repairs/repairs";
import { plural } from "@/lib/todo/todo";
import { cn } from "@/lib/utils";
import { Field, useLeaveWarning } from "./content-form-parts";
import { FormLayout, useFirstError } from "./form-layout";
import { FormSection } from "./purchase-parts";
import { CustomerPicker } from "./quotation-form";
import { area, btn, input } from "./styles";

const isDay = (d: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d));
const two = "grid gap-4 sm:grid-cols-2";

/** Boxes for some of an object's texts, showing the errors saved under `at`. */
function boxes<T extends object>(props: {
  uid: string;
  /** Before the field's name: "items.0." */
  at?: string;
  values: T;
  errors: Record<string, string>;
  onChange: (patch: Partial<T>) => void;
}) {
  const { uid, at = "", values, errors, onChange } = props;
  type Key = keyof T & string;
  type Extra = { hint?: ReactNode; placeholder?: string };
  const attrs = (key: Key) => ({
    id: `${uid}-${at}${key}`,
    value: String(values[key] ?? ""),
    "aria-invalid": Boolean(errors[at + key]),
    onChange: (e: { target: { value: string } }) =>
      onChange({ [key]: e.target.value } as Partial<T>),
  });
  const wrap = (key: Key, label: string, hint: ReactNode, box: ReactNode) => (
    <Field
      id={`${uid}-${at}${key}`}
      label={label}
      error={errors[at + key]}
      hint={hint}
    >
      {box}
    </Field>
  );
  return {
    box: (
      key: Key,
      label: string,
      {
        hint,
        ...rest
      }: Extra & React.InputHTMLAttributes<HTMLInputElement> = {},
    ) =>
      wrap(
        key,
        label,
        hint,
        <input
          autoComplete="off"
          className={input}
          {...attrs(key)}
          {...rest}
        />,
      ),
    text: (
      key: Key,
      label: string,
      rows: number,
      maxLength: number,
      { hint, placeholder }: Extra = {},
    ) =>
      wrap(
        key,
        label,
        hint,
        <textarea
          rows={rows}
          maxLength={maxLength}
          placeholder={placeholder}
          className={area}
          {...attrs(key)}
        />,
      ),
  };
}

export function RepairForm({ initial }: { initial: RepairFormValues }) {
  const uid = useId();
  const [v, setV] = useState(initial);
  const [added, setAdded] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [state, action, pending] = useActionState<DocSaveState, FormData>(
    saveRepair,
    {},
  );
  const errors = state.fieldErrors ?? {};
  const form = useFirstError(state);
  useLeaveWarning(dirty && !pending);
  const [last, setLast] = useState(state);
  if (state !== last) {
    setLast(state);
    if (state.error) setDirty(true);
  }
  const patch = (p: Partial<RepairFormValues>) => {
    setV((prev) => ({ ...prev, ...p }));
    setDirty(true);
  };
  const patchItem = (key: string, p: Partial<RepairItemValues>) =>
    patch({ items: v.items.map((i) => (i.key === key ? { ...i, ...p } : i)) });

  const main = boxes({ uid, values: v, errors, onChange: patch });
  const named = v.items.filter((i) => i.productName.trim());
  const noSerial = named.filter((i) => !i.serial.trim()).length;
  const later =
    v.findings !== null || v.workDone !== null || v.partsReplaced !== null;

  return (
    <form
      ref={form}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData();
        const { number: _, together: __, items, ...rest } = v;
        data.set(
          "payload",
          JSON.stringify({
            ...rest,
            items: items.map(({ key: _key, ...item }) => item),
          }),
        );
        setDirty(false);
        startTransition(() => action(data));
      }}
    >
      <FormLayout
        label={v.id ? "Repair job" : "First job number"}
        figure={v.number}
        note={v.company || v.name || "No customer yet"}
        rows={[
          {
            label: "Received",
            value: isDay(v.receivedOn) ? formatDay(v.receivedOn) : "Not set",
          },
          isDay(v.promisedOn) && {
            label: "Promised for",
            value: formatDay(v.promisedOn),
          },
          ...named.map((i, n) => ({
            label: v.items.length > 1 ? `${n + 1}.` : "Equipment",
            value: i.productName,
          })),
        ]}
        extra={
          noSerial
            ? `${noSerial === 1 ? "One has" : `${noSerial} have`} no serial number. Without it there can be no repair warranty; you can add it later.`
            : null
        }
        save={{
          label: v.id
            ? "Save changes"
            : v.items.length > 1
              ? `Take in ${plural(v.items.length, "item")}`
              : "Take it in",
        }}
        state={state}
        pending={pending}
        dirty={dirty}
      >
        <FormSection
          title="Customer"
          description={
            v.together.length
              ? `The same for ${v.together.join(", ")}, received together.`
              : "Pick a customer, or type a new one: they're matched by mobile number."
          }
        >
          <div className={two}>
            <div className="sm:col-span-2">
              <CustomerPicker
                picked={
                  v.customerId
                    ? { id: v.customerId, label: v.company || v.name }
                    : null
                }
                onPick={(c) =>
                  patch({
                    customerId: c.id,
                    name: c.name,
                    company: c.company,
                    phone: c.phone,
                    address: c.address,
                  })
                }
                onClear={() =>
                  patch({
                    customerId: null,
                    name: "",
                    company: "",
                    phone: "",
                    address: "",
                  })
                }
              />
            </div>
            {main.box("company", "Company", { maxLength: 160 })}
            {main.box("name", "Contact person", { maxLength: 120 })}
            {main.box("phone", "Mobile", { type: "tel", maxLength: 25 })}
            {main.text("address", "Address", 2, 600)}
          </div>
        </FormSection>

        <FormSection title="Receiving">
          <div className={two}>
            {main.box("receivedOn", "Received on", {
              type: "date",
              max: dhakaToday(),
            })}
            {main.box("promisedOn", "Promised for", {
              type: "date",
              min: v.receivedOn || undefined,
              hint: "Leave empty if you haven't promised a day.",
            })}
            {main.box("broughtBy", "Brought by", {
              maxLength: 120,
              hint: "If someone else handed it over, or the courier's name.",
            })}
          </div>
        </FormSection>

        {v.items.map((item, i) => {
          const f = boxes({
            uid,
            at: `items.${i}.`,
            values: item,
            errors,
            onChange: (p) => patchItem(item.key, p),
          });
          return (
            <FormSection
              key={item.key}
              title={v.items.length > 1 ? `Equipment ${i + 1}` : "Equipment"}
              actions={
                v.items.length > 1 ? (
                  <button
                    type="button"
                    onClick={() =>
                      patch({ items: v.items.filter((x) => x !== item) })
                    }
                    className={btn}
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                    Remove
                    <span className="sr-only"> equipment {i + 1}</span>
                  </button>
                ) : null
              }
            >
              <div className={two}>
                <div className="sm:col-span-2">
                  {f.box("productName", "What it is", {
                    maxLength: 200,
                    placeholder: "e.g. Digital multimeter",
                  })}
                </div>
                {f.box("brand", "Brand", { maxLength: 80 })}
                {f.box("model", "Model", { maxLength: 120 })}
                {f.box("serial", "Serial number", {
                  maxLength: 80,
                  hint: "Needed for a repair warranty.",
                })}
                <div className="sm:col-span-2">
                  {f.text(
                    "problem",
                    "Problem, as the customer tells it",
                    3,
                    2000,
                  )}
                </div>
                {f.text("accessories", "What came with it", 3, 2000, {
                  placeholder: "One per line: test leads, case, charger…",
                })}
                {f.text("condition", "Condition on arrival", 3, 1000, {
                  placeholder: "Scratches, broken parts, missing screws…",
                })}
              </div>
            </FormSection>
          );
        })}

        {v.id ? null : (
          <button
            type="button"
            disabled={v.items.length >= MAX_REPAIR_ITEMS}
            onClick={() => {
              setAdded(added + 1);
              patch({ items: [...v.items, emptyRepairItem(`new-${added}`)] });
            }}
            className={cn(btn, "h-11 w-full border-dashed")}
          >
            <Plus className="size-4" aria-hidden="true" />
            Add another piece of equipment
          </button>
        )}

        {later ? (
          <FormSection
            title="Check and repair"
            description="Printed on the service report."
          >
            <div className="space-y-4">
              {v.findings === null
                ? null
                : main.text("findings", "What we found", 4, 2000)}
              {v.workDone === null
                ? null
                : main.text(
                    "workDone",
                    v.partsReplaced === null
                      ? "Why it wasn't repaired"
                      : "Work done",
                    4,
                    2000,
                  )}
              {v.partsReplaced === null
                ? null
                : main.text("partsReplaced", "Parts replaced", 3, 2000)}
            </div>
          </FormSection>
        ) : null}
      </FormLayout>
    </form>
  );
}
