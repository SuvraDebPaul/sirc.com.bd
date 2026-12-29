// src/components/admin/accounts/vat-form.tsx
// Issues a Mushak 6.3 or 6.7, cancels one, and holds the BIN details they print.
"use client";

import { startTransition, useActionState, useId, useState } from "react";
import { DeleteDialog } from "@/components/admin/shared/delete-record";
import {
  AreaField,
  GivenField,
  SelectField,
  TextField,
} from "@/components/admin/shared/forms/fields";
import { FormSection } from "@/components/admin/shared/forms/form-section";
import {
  RecordForm,
  useRecordForm,
} from "@/components/admin/shared/forms/record-form";
import { btn, primary } from "@/components/admin/shared/styles";
import {
  cancelVatForm,
  issueVatForm,
  saveVatSettings,
} from "@/lib/admin/accounts/vat-actions";
import type { DocSaveState } from "@/lib/admin/shared/document-input";
import { formatPrice } from "@/lib/catalog/format";
import { formatDay } from "@/lib/dates";
import { answered } from "@/lib/forms/answered";
import { cn } from "@/lib/utils";
import {
  BUYER_BIN_FROM,
  readBin,
  type VatFormValues,
  vatLines,
  vatTotals,
} from "@/lib/vat/forms";

const send = (action: (data: FormData) => void, payload: unknown) => {
  const data = new FormData();
  data.set("payload", JSON.stringify(payload));
  startTransition(() => action(data));
};

/** Offered when the invoice adds no VAT of its own. */
const RATES = [15, 10, 7.5, 5];

export function VatIssueForm({ initial }: { initial: VatFormValues }) {
  const form = useRecordForm(initial, issueVatForm);
  const { id, v, patch, errors } = form;

  const asked = initial.rate === null;
  const included = asked ? (v.rate ?? 0) > 0 : v.included;
  const lines = vatLines(v.input, v.rate ?? 0, included);
  const t = vatTotals(lines);
  const sale = v.kind === "INVOICE";
  const large = sale && t.total > BUYER_BIN_FROM;
  const gap = v.total - t.total;
  const box = (
    name:
      | "buyerName"
      | "buyerBin"
      | "destination"
      | "vehicle"
      | "signerName"
      | "signerDesignation",
    label: string,
    max: number,
    hint?: string,
  ) => (
    <TextField {...form.bind(name)} label={label} hint={hint} maxLength={max} />
  );

  return (
    <RecordForm
      form={form}
      onSubmit={() =>
        form.submit({
          kind: v.kind,
          sourceId: v.sourceId,
          date: v.date,
          time: v.time,
          rate: asked ? v.rate : null,
          buyerName: v.buyerName,
          buyerBin: v.buyerBin,
          buyerAddress: v.buyerAddress,
          destination: v.destination,
          vehicle: v.vehicle,
          signerName: v.signerName,
          signerDesignation: v.signerDesignation,
        })
      }
      label="VAT"
      figure={formatPrice(t.vat)}
      note={`on ${formatPrice(t.value)}`}
      rows={[
        { label: "Number", value: v.number },
        { label: "Issued", value: v.date ? formatDay(v.date) : "No date" },
        { label: "Buyer", value: v.buyerName || "Not named" },
        {
          label: "Total with VAT",
          value: formatPrice(t.total),
          strong: true,
        },
      ]}
      extra={<p>The number is taken when you save, and stays used.</p>}
      save={{ label: sale ? "Issue Mushak 6.3" : "Issue Mushak 6.7" }}
      problem={
        asked && v.rate === null ? "Say whether the prices include VAT." : null
      }
      disabled={asked && v.rate === null}
    >
      <FormSection title="Issue">
        <div className="grid gap-4 sm:grid-cols-3">
          <GivenField label="Number" value={v.number} />
          <TextField
            {...form.bind("date")}
            label="Date of issue"
            type="date"
            min={v.sourceDay}
          />
          <TextField {...form.bind("time")} label="Time of issue" type="time" />
          {asked ? (
            <div className="sm:col-span-3">
              <SelectField
                id={id("rate")}
                label="VAT in this invoice's prices"
                error={errors.rate}
                hint="The invoice adds no VAT, so say whether its prices already have VAT in them. If you're not sure, ask your accountant."
                value={v.rate ?? ""}
                onText={(text) =>
                  patch({
                    rate: text === "" ? null : +text,
                  })
                }
              >
                <option value="">Choose…</option>
                {RATES.map((r) => (
                  <option key={r} value={r}>
                    The prices include {r}% VAT
                  </option>
                ))}
                <option value={0}>No VAT on this sale</option>
              </SelectField>
            </div>
          ) : null}
        </div>
      </FormSection>

      <FormSection title="Buyer">
        <div className="grid gap-4 sm:grid-cols-2">
          {box("buyerName", "Name", 160)}
          {box("buyerBin", "BIN", 20, "13 digits.")}
          {large && !readBin(v.buyerBin) ? (
            <p className="rounded-xl border border-amber-500/30 bg-amber-50 p-3 text-sm text-amber-900 sm:col-span-2">
              This sale is above {formatPrice(BUYER_BIN_FROM)}, where the
              buyer&apos;s BIN and address are required. Leave the BIN empty
              only if they have none.
            </p>
          ) : null}
          <AreaField
            {...form.bind("buyerAddress")}
            label="Address"
            wide
            rows={2}
            maxLength={300}
          />
          {sale ? (
            <>
              {box("destination", "Where the goods go", 300)}
              {box(
                "vehicle",
                "Vehicle type and number",
                120,
                "Leave empty if there's none.",
              )}
            </>
          ) : null}
        </div>
      </FormSection>

      <FormSection
        title="Goods and VAT"
        description={
          sale
            ? `From invoice ${v.sourceNumber}, prices without VAT.`
            : `From credit note ${v.sourceNumber}, against Mushak 6.3 number ${v.against}.`
        }
      >
        <ul className="-mx-3 -mt-2">
          {lines.map((l, i) => (
            <li
              // biome-ignore lint/suspicious/noArrayIndexKey: the lines are fixed
              key={i}
              className="flex items-start justify-between gap-4 px-3 py-2.5 text-sm"
            >
              <span className="min-w-0">
                <span className="block font-semibold">{l.name}</span>
                <span className="block text-[13px] text-muted-foreground tabular-nums">
                  {l.quantity ? `${l.quantity} ${l.unit}` : "Price only"} ·{" "}
                  {formatPrice(l.value)} without VAT ·{" "}
                  {l.rate ? `${l.rate}% VAT ${formatPrice(l.vat)}` : "no VAT"}
                </span>
              </span>
              <span className="shrink-0 font-semibold tabular-nums">
                {formatPrice(l.value + l.vat)}
              </span>
            </li>
          ))}
        </ul>
        {gap ? (
          <p className="mt-3 text-xs text-muted-foreground">
            The {sale ? "invoice" : "credit note"} says {formatPrice(v.total)}.
            The {formatPrice(Math.abs(gap))} difference is AIT or rounding,
            which don&apos;t belong on a VAT form.
          </p>
        ) : null}
      </FormSection>

      <FormSection title="Signed by">
        <div className="grid gap-4 sm:grid-cols-2">
          {box("signerName", "Name", 120)}
          {box("signerDesignation", "Designation", 120)}
        </div>
      </FormSection>
    </RecordForm>
  );
}

export function CancelVatForm({
  id,
  number,
  className = cn(btn, "text-destructive hover:border-destructive/40"),
}: {
  id: string;
  number: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const field = useId();
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        Cancel this form
      </button>
      {open ? (
        <DeleteDialog
          title="Mark as cancelled"
          onClose={() => setOpen(false)}
          onDelete={async () => {
            const res = await cancelVatForm(id, reason);
            if (!res.error) setOpen(false);
            return res.error ? { error: res.error } : undefined;
          }}
        >
          <p className="text-sm">
            Number <span className="font-mono">{number}</span> stays used and
            prints as cancelled. This can&apos;t be undone. Get the buyer&apos;s
            copy back.
          </p>
          <TextField
            id={field}
            label="Reason"
            value={reason}
            maxLength={200}
            autoComplete="off"
            onText={setReason}
          />
        </DeleteDialog>
      ) : null}
    </>
  );
}

export function VatSettingsForm({
  initial,
  fiscalYear,
}: {
  initial: {
    name: string;
    bin: string;
    address: string;
    nextInvoice: number;
    nextCredit: number;
  };
  fiscalYear: string;
}) {
  const uid = useId();
  const [v, setV] = useState(initial);
  const [state, action, pending] = useActionState<DocSaveState, FormData>(
    answered(saveVatSettings),
    {},
  );
  const errors = state.fieldErrors ?? {};
  const box = (
    name: keyof typeof initial,
    label: string,
    hint?: string,
    numeric?: boolean,
  ) => (
    <TextField
      id={`${uid}-${name}`}
      label={label}
      error={errors[name]}
      hint={hint}
      value={v[name]}
      maxLength={300}
      inputMode={numeric ? "numeric" : undefined}
      autoComplete="off"
      onText={(text) => setV((p) => ({ ...p, [name]: text }))}
    />
  );
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        send(action, v);
      }}
      className="space-y-4"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        {box("name", "Registered name", "As on the BIN certificate.")}
        {box("bin", "BIN", "13 digits.", true)}
        <div className="sm:col-span-2">
          {box("address", "Address forms are issued from")}
        </div>
        {box(
          "nextInvoice",
          "Next Mushak 6.3 number",
          `For ${fiscalYear}. Continue from your paper book if you have one.`,
          true,
        )}
        {box(
          "nextCredit",
          "Next Mushak 6.7 number",
          "Both start again at 1 every July.",
          true,
        )}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className={primary}>
          {pending ? "Saving…" : "Save"}
        </button>
        {state.error ? (
          <p role="alert" className="text-sm text-destructive">
            {state.error}
          </p>
        ) : state.ok && !pending ? (
          <output className="text-sm text-emerald-700">Saved.</output>
        ) : null}
      </div>
    </form>
  );
}
