// src/components/admin/supplier-payment-form.tsx
// Record a payment to a supplier: who, how much, from which account, and how it's split over
// their unpaid purchases. Anything not applied is an advance with them.
"use client";

import { Loader2, Sparkles, Warehouse, X } from "lucide-react";
import { startTransition, useActionState, useId, useState } from "react";
import type { DocSaveState } from "@/lib/admin/document-input";
import { searchSuppliers } from "@/lib/admin/supplier-actions";
import {
  deleteSupplierPayment,
  openPurchasesFor,
  saveSupplierPayment,
} from "@/lib/admin/supplier-payment-actions";
import type {
  SupplierHit,
  SupplierPaymentFormValues,
} from "@/lib/purchases/form";
import { currencies, formatMoney, round2, TAKA } from "@/lib/purchases/money";
import { formatDay } from "@/lib/quotations/dates";
import { cn } from "@/lib/utils";
import { Field, useLeaveWarning } from "./content-form-parts";
import {
  AmountInput,
  DeleteRecord,
  FormSection,
  PickedRow,
  SaveBar,
  SearchPicker,
} from "./purchase-parts";
import { area, btn, input } from "./styles";

export function SupplierPaymentForm({
  initial,
}: {
  initial: SupplierPaymentFormValues;
}) {
  const uid = useId();
  const id = (n: string) => `${uid}-${n}`;
  const [v, setV] = useState(initial);
  const [dirty, setDirty] = useState(false);
  const [changing, setChanging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [state, action, pending] = useActionState<DocSaveState, FormData>(
    saveSupplierPayment,
    {},
  );
  const errors = state.fieldErrors ?? {};
  useLeaveWarning(dirty && !pending);
  const [last, setLast] = useState(state);
  if (state !== last) {
    setLast(state);
    if (state.error) setDirty(true);
  }
  const patch = (p: Partial<SupplierPaymentFormValues>) => {
    setV((prev) => ({ ...prev, ...p }));
    setDirty(true);
  };

  const taka = v.currency === TAKA;
  // Only purchases in the payment's currency can take it
  const open = v.purchases.filter((p) => p.currency === v.currency);
  const others = v.purchases.length - open.length;
  const used = round2(open.reduce((n, p) => n + p.applied, 0));
  const excess = round2(v.amount - used);

  const setApplied = (purchaseId: string, amount: number) =>
    patch({
      purchases: v.purchases.map((p) =>
        p.id === purchaseId
          ? { ...p, applied: Math.min(amount, p.balance) }
          : p,
      ),
    });
  /** Applies the payment to the oldest purchases first. */
  const autoApply = () => {
    let left = v.amount;
    patch({
      purchases: v.purchases.map((p) => {
        if (p.currency !== v.currency) return p;
        const applied = Math.min(left, p.balance);
        left = round2(left - applied);
        return { ...p, applied };
      }),
    });
  };
  const pickSupplier = async (s: SupplierHit) => {
    patch({
      supplier: { id: s.id, label: s.name },
      currency: s.currency,
      purchases: [],
    });
    setChanging(false);
    setLoading(true);
    try {
      const purchases = await openPurchasesFor(s.id, v.id);
      setV((prev) =>
        prev.supplier?.id === s.id ? { ...prev, purchases } : prev,
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData();
        data.set(
          "payload",
          JSON.stringify({
            id: v.id,
            supplierId: v.supplier?.id ?? "",
            date: v.date,
            currency: v.currency,
            amount: v.amount,
            amountTaka: taka ? Math.round(v.amount) : v.amountTaka,
            mode: v.mode,
            accountId: v.accountId,
            reference: v.reference,
            notes: v.notes,
            allocations: open
              .filter((p) => p.applied > 0)
              .map((p) => ({ purchaseId: p.id, amount: p.applied })),
          }),
        );
        setDirty(false);
        startTransition(() => action(data));
      }}
      className="space-y-6"
    >
      <FormSection title="Payment">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <p className="text-sm font-medium">Supplier</p>
            {v.supplier && !changing ? (
              <PickedRow
                icon={Warehouse}
                href={`/admin/suppliers/${v.supplier.id}`}
                label={v.supplier.label}
                onChange={() => setChanging(true)}
              />
            ) : (
              <SearchPicker
                search={searchSuppliers}
                title={(s) => s.name}
                detail={(s) =>
                  [s.country, s.currency].filter(Boolean).join(" · ")
                }
                onPick={pickSupplier}
                placeholder="Select a supplier: name, country, phone or email"
                recent="Recent suppliers"
                autoFocus={changing}
                invalid={Boolean(errors.supplierId)}
              />
            )}
            {errors.supplierId ? (
              <p className="text-sm text-destructive">{errors.supplierId}</p>
            ) : null}
          </div>
          <Field
            id={id("amount")}
            label={`Amount paid (${v.currency})`}
            error={errors.amount}
          >
            <div className="flex">
              <AmountInput
                id={id("amount")}
                value={v.amount}
                onChange={(amount) => patch({ amount })}
                aria-invalid={Boolean(errors.amount)}
                className="rounded-r-none text-left text-base font-semibold"
              />
              <select
                aria-label="Currency"
                value={v.currency}
                onChange={(e) => patch({ currency: e.target.value })}
                className={cn(
                  input,
                  "w-24 shrink-0 rounded-l-none border-l-0 bg-muted/40",
                )}
              >
                {currencies.map(([code]) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </select>
            </div>
          </Field>
          {taka ? (
            <div className="hidden sm:block" />
          ) : (
            <Field
              id={id("amountTaka")}
              label="Taka that left your account"
              error={errors.amountTaka}
              hint={
                v.amount && v.amountTaka
                  ? `1 ${v.currency} = ${round2(v.amountTaka / v.amount)} taka. The bank's own fees go under Expenses or import costs.`
                  : "What the bank charged for this amount, without its fees."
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
          <Field id={id("date")} label="Payment date" error={errors.date}>
            <input
              id={id("date")}
              type="date"
              value={v.date}
              onChange={(e) => patch({ date: e.target.value })}
              aria-invalid={Boolean(errors.date)}
              className={input}
            />
          </Field>
          <div className="grid content-start gap-1.5">
            <span className="text-sm font-medium">Voucher number</span>
            <p className="flex h-10 items-center rounded-lg border bg-muted/40 px-3 font-mono text-sm text-muted-foreground">
              {v.number}
              {v.id ? "" : " (on save)"}
            </p>
          </div>
          <Field id={id("mode")} label="Payment mode" error={errors.mode}>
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
            label="Paid from"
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
          <div className="sm:col-span-2">
            <Field
              id={id("reference")}
              label="Reference"
              error={errors.reference}
              hint="Cheque, transfer, T/T or L/C number."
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
          </div>
        </div>
      </FormSection>

      <FormSection
        title="Apply to purchases"
        description={
          !v.supplier
            ? "Pick the supplier to see their unpaid purchases."
            : open.length
              ? `${open.length} unpaid in ${v.currency}.`
              : `Nothing unpaid in ${v.currency}: the whole amount is kept as an advance.`
        }
      >
        {loading ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            Loading purchases…
          </p>
        ) : open.length ? (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={autoApply}
                disabled={!v.amount}
                className={btn}
              >
                <Sparkles className="size-4" aria-hidden="true" />
                Apply oldest first
              </button>
              <button
                type="button"
                onClick={() =>
                  patch({
                    purchases: v.purchases.map((p) => ({ ...p, applied: 0 })),
                  })
                }
                className={btn}
              >
                <X className="size-4" aria-hidden="true" />
                Clear applied amounts
              </button>
            </div>
            <div className="overflow-x-auto rounded-xl border">
              <table className="w-full min-w-[36rem] text-sm">
                <thead className="bg-muted/40 text-left text-xs text-muted-foreground uppercase">
                  <tr>
                    <th className="px-3 py-2 font-medium">Purchase</th>
                    <th className="px-3 py-2 font-medium">Bill</th>
                    <th className="px-3 py-2 font-medium">Pay by</th>
                    <th className="px-3 py-2 text-right font-medium">
                      Left to pay
                    </th>
                    <th className="w-44 px-3 py-2 text-right font-medium">
                      This payment
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {open.map((p) => (
                    <tr key={p.id}>
                      <td className="px-3 py-2 whitespace-nowrap">
                        <span className="block font-mono text-[13px] font-semibold">
                          {p.number}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {formatDay(p.orderDate)}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">
                        {p.billNumber ?? "Not billed"}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap text-muted-foreground">
                        {p.dueDate ? formatDay(p.dueDate) : "—"}
                      </td>
                      <td className="px-3 py-2 text-right whitespace-nowrap tabular-nums">
                        {formatMoney(p.balance, p.currency)}
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setApplied(p.id, p.balance)}
                            className="text-xs font-medium text-primary hover:underline"
                            title="Pay this purchase in full"
                          >
                            Full
                          </button>
                          <AmountInput
                            aria-label={`Payment for ${p.number}`}
                            value={p.applied}
                            onChange={(n) => setApplied(p.id, n)}
                            className="h-9 w-28"
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
        {others && !loading ? (
          <p className="mt-3 text-xs text-muted-foreground">
            {others} more unpaid in another currency. Record a separate payment
            for {others === 1 ? "it" : "those"}.
          </p>
        ) : null}
        {errors.allocations ? (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {errors.allocations}
          </p>
        ) : null}
        <dl className="mt-5 ml-auto max-w-sm space-y-1.5 rounded-xl border bg-muted/20 p-4 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">Amount paid</dt>
            <dd className="tabular-nums">
              {formatMoney(v.amount, v.currency)}
            </dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">Applied to purchases</dt>
            <dd className="tabular-nums">{formatMoney(used, v.currency)}</dd>
          </div>
          <div
            className={cn(
              "flex justify-between gap-4 border-t pt-1.5 font-semibold",
              excess < 0 && "text-destructive",
            )}
          >
            <dt>
              {excess < 0 ? "Applied more than paid" : "Advance with them"}
            </dt>
            <dd className="tabular-nums">
              {formatMoney(Math.abs(excess), v.currency)}
            </dd>
          </div>
        </dl>
      </FormSection>

      <FormSection title="Notes">
        <Field id={id("notes")} label="Notes (internal)" error={errors.notes}>
          <textarea
            id={id("notes")}
            rows={3}
            maxLength={1000}
            value={v.notes}
            onChange={(e) => patch({ notes: e.target.value })}
            className={area}
          />
        </Field>
      </FormSection>

      <SaveBar
        error={state.error}
        pending={pending}
        dirty={dirty}
        disabled={excess < 0}
        label={v.id ? "Save changes" : "Record payment"}
      >
        <span className="font-semibold text-foreground tabular-nums">
          {formatMoney(v.amount, v.currency)}
        </span>
        {v.supplier ? ` to ${v.supplier.label}` : ""}
      </SaveBar>
    </form>
  );
}

export function DeleteSupplierPayment({
  id,
  number,
  purchases,
}: {
  id: string;
  number: string;
  /** Purchase numbers it was applied to. */
  purchases: string[];
}) {
  return (
    <DeleteRecord
      title="Delete payment"
      onDelete={() => deleteSupplierPayment(id)}
    >
      Delete payment <span className="font-mono">{number}</span>?
      {purchases.length
        ? ` ${purchases.join(", ")} will show as unpaid again.`
        : ""}{" "}
      This can&apos;t be undone.
    </DeleteRecord>
  );
}
