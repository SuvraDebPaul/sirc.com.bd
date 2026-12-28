// src/components/admin/warranty-form.tsx
// A repair warranty certificate, new or corrected, and corrections on a product's one (which
// is made from its challan).
"use client";

import {
  type ReactNode,
  startTransition,
  useActionState,
  useId,
  useState,
} from "react";
import type { DocSaveState } from "@/lib/admin/document-input";
import { saveWarranty } from "@/lib/admin/warranty-actions";
import { serialList } from "@/lib/deliveries/form";
import { formatDay } from "@/lib/quotations/dates";
import { plural } from "@/lib/todo/todo";
import {
  maxMonths,
  periodText,
  type WarrantyFormValues,
  warrantyEnd,
} from "@/lib/warranty/warranty";
import { Field, useLeaveWarning } from "./content-form-parts";
import { FormLayout, GivenField, useFirstError } from "./form-layout";
import { FormSection } from "./purchase-parts";
import { CustomerPicker } from "./quotation-form";
import { area, input } from "./styles";

const isDay = (d: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d));
const two = "grid gap-4 sm:grid-cols-2";

export function WarrantyForm({
  initial,
  signers,
}: {
  initial: WarrantyFormValues;
  signers: { id: string; name: string; designation: string | null }[];
}) {
  const uid = useId();
  const [v, setV] = useState(initial);
  const [months, setMonths] = useState(String(initial.months));
  const [dirty, setDirty] = useState(false);
  const [state, action, pending] = useActionState<DocSaveState, FormData>(
    saveWarranty,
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
  const patch = (p: Partial<WarrantyFormValues>) => {
    setV((prev) => ({ ...prev, ...p }));
    setDirty(true);
  };
  const repair = v.kind === "REPAIR";
  const most = maxMonths(v.kind);
  const n = Number(months);
  const goodMonths = /^\d{1,3}$/.test(months) && n >= 1 && n <= most;
  const until =
    goodMonths && isDay(v.startDate) ? warrantyEnd(v.startDate, n) : null;
  const serials = serialList(v.serials);

  type Key = {
    [K in keyof WarrantyFormValues]: WarrantyFormValues[K] extends string
      ? K
      : never;
  }[keyof WarrantyFormValues];
  const attrs = (key: Key) => ({
    id: `${uid}-${key}`,
    value: v[key],
    "aria-invalid": Boolean(errors[key]),
    onChange: (
      e: React.ChangeEvent<
        HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
      >,
    ) => patch({ [key]: e.target.value }),
  });
  const box = (
    key: Key,
    label: string,
    rest: React.InputHTMLAttributes<HTMLInputElement> & {
      hint?: ReactNode;
    } = {},
  ) => {
    const { hint, ...more } = rest;
    return (
      <Field id={`${uid}-${key}`} label={label} error={errors[key]} hint={hint}>
        <input autoComplete="off" className={input} {...attrs(key)} {...more} />
      </Field>
    );
  };
  const text = (
    key: Key,
    label: string,
    rows: number,
    maxLength: number,
    hint?: ReactNode,
  ) => (
    <Field id={`${uid}-${key}`} label={label} error={errors[key]} hint={hint}>
      <textarea
        rows={rows}
        maxLength={maxLength}
        className={area}
        {...attrs(key)}
      />
    </Field>
  );

  return (
    <form
      ref={form}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData();
        const { challan: _, number: __, kind: ___, ...rest } = v;
        data.set(
          "payload",
          JSON.stringify({ ...rest, months: goodMonths ? n : 0 }),
        );
        setDirty(false);
        startTransition(() => action(data));
      }}
    >
      <FormLayout
        label="Under warranty until"
        figure={until ? formatDay(until) : "Not set"}
        note={v.company || v.name || "No customer yet"}
        rows={[
          { label: "Certificate", value: v.number },
          goodMonths && { label: "Period", value: periodText(n) },
          v.productName && {
            label: repair ? "Equipment" : "Product",
            value: v.productName,
          },
          {
            label: "Serial numbers",
            value: serials.length || "None yet",
            strong: true,
          },
        ]}
        extra={
          serials.length
            ? null
            : "Without a serial number there's no certificate."
        }
        save={{ label: v.id ? "Save changes" : "Make certificate" }}
        state={state}
        pending={pending}
        dirty={dirty}
      >
        <FormSection
          title="Customer"
          description={
            repair
              ? "Pick a customer, or type a new one: they're matched by mobile number."
              : "As printed on this certificate."
          }
        >
          <div className={two}>
            {repair ? (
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
            ) : null}
            {box("company", "Company", { maxLength: 160 })}
            {box("name", "Contact person", { maxLength: 120 })}
            {box("phone", "Mobile", { type: "tel", maxLength: 25 })}
            {text("address", "Address", 2, 600)}
          </div>
        </FormSection>

        <FormSection
          title={repair ? "Equipment" : "Product"}
          description={
            v.challan ? `From delivery challan ${v.challan.number}.` : undefined
          }
        >
          <div className={two}>
            <div className="sm:col-span-2">
              {box("productName", repair ? "Equipment" : "Product", {
                maxLength: 200,
                placeholder: repair ? "e.g. Digital multimeter" : undefined,
              })}
            </div>
            {box("brand", "Brand", { maxLength: 80 })}
            {box("model", "Model", { maxLength: 120 })}
            <div className="sm:col-span-2">
              {text(
                "serials",
                "Serial number",
                Math.min(8, Math.max(2, serials.length + 1)),
                8000,
                v.challan
                  ? `On the challan: ${v.challan.serials.join(", ") || "none any more"}.`
                  : "Required. One per line if there are more.",
              )}
            </div>
          </div>
        </FormSection>

        {repair ? (
          <FormSection title="Repair">
            <div className={two}>
              <Field
                id={`${uid}-serviceDate`}
                label="Repaired on"
                error={errors.serviceDate}
              >
                <input
                  type="date"
                  className={input}
                  {...attrs("serviceDate")}
                  onChange={(e) =>
                    patch({
                      serviceDate: e.target.value,
                      // The warranty starts with the repair until it's set apart
                      ...(v.startDate === v.serviceDate
                        ? { startDate: e.target.value }
                        : {}),
                    })
                  }
                />
              </Field>
              {box("jobRef", "Job or service report number", {
                maxLength: 80,
                hint: "If you have one.",
              })}
              {text("workDone", "Work done", 4, 2000)}
              {text(
                "partsReplaced",
                "Parts replaced",
                4,
                2000,
                "Leave empty if there were none.",
              )}
            </div>
          </FormSection>
        ) : null}

        <FormSection
          title="Warranty"
          description={
            repair ? `${most} months at most for a repair.` : undefined
          }
        >
          <div className={two}>
            {box("startDate", "Starts on", { type: "date" })}
            <Field
              id={`${uid}-months`}
              label="Period"
              error={errors.months}
              hint={until ? `Until ${formatDay(until)}.` : undefined}
            >
              {repair ? (
                <select
                  id={`${uid}-months`}
                  value={months}
                  aria-invalid={Boolean(errors.months)}
                  onChange={(e) => {
                    setMonths(e.target.value);
                    setDirty(true);
                  }}
                  className={input}
                >
                  {Array.from({ length: most }, (_, i) => String(i + 1)).map(
                    (m) => (
                      <option key={m} value={m}>
                        {plural(Number(m), "month")}
                      </option>
                    ),
                  )}
                </select>
              ) : (
                <input
                  id={`${uid}-months`}
                  inputMode="numeric"
                  maxLength={3}
                  value={months}
                  aria-label="Period in months"
                  aria-invalid={Boolean(errors.months) || !goodMonths}
                  onChange={(e) => {
                    setMonths(e.target.value.trim());
                    setDirty(true);
                  }}
                  className={input}
                />
              )}
            </Field>
            <div className="sm:col-span-2">
              {text(
                "terms",
                "Terms on the certificate",
                12,
                5000,
                "For this certificate only. The usual text is in Settings.",
              )}
            </div>
          </div>
        </FormSection>

        <FormSection title="Certificate">
          <div className={two}>
            <GivenField label="Number" value={v.number} />
            {box("issueDate", "Date", { type: "date" })}
            <Field id={`${uid}-signedById`} label="Signed by">
              <select className={input} {...attrs("signedById")}>
                <option value="">Nobody chosen</option>
                {signers.map((p) => (
                  <option key={p.id} value={p.id}>
                    {[p.name, p.designation].filter(Boolean).join(", ")}
                  </option>
                ))}
              </select>
            </Field>
          </div>
        </FormSection>
      </FormLayout>
    </form>
  );
}
