// src/components/admin/refund-form.tsx
// Money paid back: to a customer out of their advance, or by a supplier out of ours.
"use client";

import { startTransition, useActionState, useId, useState } from "react";
import type { DocSaveState } from "@/lib/admin/document-input";
import { deleteRefund, saveRefund } from "@/lib/admin/refund-actions";
import { formatMoney, round2, TAKA } from "@/lib/purchases/money";
import type { RefundFormValues } from "@/lib/returns/refund-form";
import { cn } from "@/lib/utils";
import { Field, useLeaveWarning } from "./content-form-parts";
import { FormLayout, GivenField, useFirstError } from "./form-layout";
import { AmountInput, DeleteRecord, FormSection } from "./purchase-parts";
import { area, input } from "./styles";

export function RefundForm({ initial }: { initial: RefundFormValues }) {
  const uid = useId();
  const id = (n: string) => `${uid}-${n}`;
  const [v, setV] = useState(initial);
  const [dirty, setDirty] = useState(false);
  const [state, action, pending] = useActionState<DocSaveState, FormData>(
    saveRefund,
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
  const patch = (p: Partial<RefundFormValues>) => {
    setV((prev) => ({ ...prev, ...p }));
    setDirty(true);
  };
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
    <form
      ref={form}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData();
        data.set(
          "payload",
          JSON.stringify({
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
          }),
        );
        setDirty(false);
        startTransition(() => action(data));
      }}
    >
      <FormLayout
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
            value: formatMoney(
              Math.max(0, round2(most - v.amount)),
              v.currency,
            ),
            strong: true,
          },
        ]}
        save={{ label: v.id ? "Save changes" : "Record refund" }}
        state={state}
        problem={
          over
            ? `Only ${formatMoney(most, v.currency)} can be paid back.`
            : null
        }
        pending={pending}
        dirty={dirty}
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
                      const f = v.free.find(
                        (x) => x.currency === e.target.value,
                      );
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
              <Field
                id={id("amountTaka")}
                label="Taka that reached your account"
                error={errors.amountTaka}
                hint={
                  v.amount && v.amountTaka
                    ? `1 ${v.currency} = ${round2(v.amountTaka / v.amount)} taka.${gap ? ` ${formatMoney(Math.abs(gap), TAKA)} ${gap > 0 ? "more" : "less"} than it cost when you paid: shown as an exchange ${gap > 0 ? "gain" : "loss"}.` : ""}`
                    : undefined
                }
              >
                <AmountInput
                  id={id("amountTaka")}
                  decimals={0}
                  max={1_000_000_000}
                  value={v.amountTaka}
                  onChange={(amountTaka) => patch({ amountTaka })}
                  aria-invalid={Boolean(errors.amountTaka)}
                  className="text-left"
                />
              </Field>
            )}
            <Field id={id("date")} label="Date" error={errors.date}>
              <input
                id={id("date")}
                type="date"
                value={v.date}
                onChange={(e) => patch({ date: e.target.value })}
                aria-invalid={Boolean(errors.date)}
                className={input}
              />
            </Field>
            <Field id={id("mode")} label="How it was paid" error={errors.mode}>
              <select
                id={id("mode")}
                value={v.mode}
                onChange={(e) => patch({ mode: e.target.value })}
                className={input}
              >
                {v.modes.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </Field>
            <Field
              id={id("accountId")}
              label={customer ? "Paid from" : "Paid into"}
              error={errors.accountId}
              hint="Accounts are managed in Settings."
            >
              <select
                id={id("accountId")}
                value={v.accountId ?? ""}
                onChange={(e) => patch({ accountId: e.target.value || null })}
                className={input}
              >
                {v.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
                <option value="">Not recorded</option>
              </select>
            </Field>
            <Field
              id={id("reference")}
              label="Reference"
              error={errors.reference}
              hint="Cheque or transfer number."
            >
              <input
                id={id("reference")}
                value={v.reference}
                maxLength={80}
                autoComplete="off"
                onChange={(e) => patch({ reference: e.target.value })}
                className={input}
              />
            </Field>
            <GivenField
              label="Refund number"
              value={v.id ? v.number : `${v.number}, when saved`}
            />
            <div className="sm:col-span-2">
              <Field
                id={id("notes")}
                label="Notes (internal)"
                error={errors.notes}
              >
                <textarea
                  id={id("notes")}
                  rows={3}
                  maxLength={1000}
                  value={v.notes}
                  onChange={(e) => patch({ notes: e.target.value })}
                  className={area}
                />
              </Field>
            </div>
          </div>
        </FormSection>
      </FormLayout>
    </form>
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
