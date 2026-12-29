// src/components/admin/sales/refund-form.tsx
// Money paid back: to a customer out of their advance, or by a supplier out of ours.
"use client";

import { DeleteRecord } from "@/components/admin/shared/delete-record";
import { AmountInput } from "@/components/admin/shared/forms/amount-input";
import {
  AccountField,
  AmountField,
  ModeField,
} from "@/components/admin/shared/forms/choice-fields";
import {
  AreaField,
  Field,
  GivenField,
  TextField,
} from "@/components/admin/shared/forms/fields";
import { FormSection } from "@/components/admin/shared/forms/form-section";
import {
  RecordForm,
  useRecordForm,
} from "@/components/admin/shared/forms/record-form";
import { input } from "@/components/admin/shared/styles";
import { deleteRefund, saveRefund } from "@/lib/admin/sales/refund-actions";
import { formatMoney, round2, TAKA } from "@/lib/purchases/money";
import type { RefundFormValues } from "@/lib/returns/refund-form";
import { cn } from "@/lib/utils";

export function RefundForm({ initial }: { initial: RefundFormValues }) {
  const form = useRecordForm(initial, saveRefund);
  const { id, v, patch, errors } = form;

  const customer = v.kind === "CUSTOMER";
  const taka = v.currency === TAKA;
  const free = v.free.find((f) => f.currency === v.currency);
  const most = free?.amount ?? 0;
  const over = v.amount > most;
  // What this part of the advance was in taka when it was paid
  const was = free?.amount
    ? Math.round((free.taka * Math.min(v.amount, most)) / free.amount)
    : 0;
  const gap = v.amountTaka - was;

  return (
    <RecordForm
      form={form}
      onSubmit={() =>
        form.submit({
          id: v.id,
          kind: v.kind,
          partyId: v.party.id,
          date: v.date,
          currency: v.currency,
          amount: v.amount,
          amountTaka: v.amountTaka,
          mode: v.mode,
          accountId: v.accountId,
          reference: v.reference,
          notes: v.notes,
        })
      }
      label={customer ? "You pay back" : "They pay back"}
      figure={formatMoney(v.amount, v.currency)}
      note={`${customer ? "To" : "From"} ${v.party.name}`}
      rows={[
        { label: "Unused advance", value: formatMoney(most, v.currency) },
        !taka && {
          label: "Reached your account",
          value: formatMoney(v.amountTaka, TAKA),
        },
        {
          label: "Advance left after",
          value: formatMoney(Math.max(0, round2(most - v.amount)), v.currency),
          strong: true,
        },
      ]}
      save={{ label: v.id ? "Save changes" : "Record refund" }}
      problem={
        over ? `Only ${formatMoney(most, v.currency)} can be paid back.` : null
      }
      disabled={over || !v.amount}
    >
      <FormSection
        title="Refund"
        description={`${customer ? "Their" : "Our"} unused advance: ${v.free.map((f) => formatMoney(f.amount, f.currency)).join(" and ") || "none"}.`}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            id={id("amount")}
            label={`${customer ? "Amount paid back" : "Amount they paid back"} (${v.currency})`}
            error={errors.amount}
            hint={`Up to ${formatMoney(most, v.currency)}.`}
          >
            <div className="flex">
              <AmountInput
                id={id("amount")}
                decimals={customer ? 0 : 2}
                value={v.amount}
                onChange={(amount) => patch({ amount })}
                aria-invalid={Boolean(errors.amount) || over}
                className={cn(
                  "text-left text-base font-semibold",
                  v.free.length > 1 && "rounded-r-none",
                )}
              />
              {v.free.length > 1 ? (
                <select
                  aria-label="Currency"
                  value={v.currency}
                  onChange={(e) => {
                    const f = v.free.find((x) => x.currency === e.target.value);
                    if (f)
                      patch({
                        currency: f.currency,
                        amount: f.amount,
                        amountTaka: f.taka,
                      });
                  }}
                  className={cn(
                    input,
                    "w-24 shrink-0 rounded-l-none border-l-0 bg-muted/40",
                  )}
                >
                  {v.free.map((f) => (
                    <option key={f.currency} value={f.currency}>
                      {f.currency}
                    </option>
                  ))}
                </select>
              ) : null}
            </div>
          </Field>
          {taka ? null : (
            <AmountField
              {...form.amount("amountTaka")}
              label="Taka that reached your account"
              hint={
                v.amount && v.amountTaka
                  ? `1 ${v.currency} = ${round2(v.amountTaka / v.amount)} taka.${gap ? ` ${formatMoney(Math.abs(gap), TAKA)} ${gap > 0 ? "more" : "less"} than it cost when you paid: shown as an exchange ${gap > 0 ? "gain" : "loss"}.` : ""}`
                  : undefined
              }
              decimals={0}
              max={1_000_000_000}
            />
          )}
          <TextField {...form.bind("date")} label="Date" type="date" />
          <ModeField
            {...form.bind("mode")}
            label="How it was paid"
            modes={v.modes}
          />
          <AccountField
            {...form.choice("accountId")}
            label={customer ? "Paid from" : "Paid into"}
            accounts={v.accounts}
          />
          <TextField
            {...form.bind("reference")}
            label="Reference"
            hint="Cheque or transfer number."
            maxLength={80}
            autoComplete="off"
          />
          <GivenField
            label="Refund number"
            value={v.id ? v.number : `${v.number}, when saved`}
          />
          <AreaField
            {...form.bind("notes")}
            label="Notes (internal)"
            wide
            rows={3}
            maxLength={1000}
          />
        </div>
      </FormSection>
    </RecordForm>
  );
}

export function DeleteRefund({ id, number }: { id: string; number: string }) {
  return (
    <DeleteRecord title="Delete refund" onDelete={() => deleteRefund(id)}>
      Delete refund <span className="font-semibold">{number}</span>? The money
      shows as an unused advance again. This can&apos;t be undone.
    </DeleteRecord>
  );
}
