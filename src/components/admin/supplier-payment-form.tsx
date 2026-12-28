// src/components/admin/supplier-payment-form.tsx
// Record a payment to a supplier: who, how much, from which account, and how it's split over
// their unpaid purchases. Anything not applied is an advance with them.
"use client";

import { Loader2, Warehouse } from "lucide-react";
import { startTransition, useActionState, useId, useState } from "react";
import type { DocSaveState } from "@/lib/admin/document-input";
import { searchSuppliers } from "@/lib/admin/supplier-actions";
import {
  deleteSupplierPayment,
  openPurchasesFor,
  saveSupplierPayment,
} from "@/lib/admin/supplier-payment-actions";
import { formatPrice } from "@/lib/catalog/format";
import type {
  SupplierHit,
  SupplierPaymentFormValues,
} from "@/lib/purchases/form";
import { currencies, formatMoney, round2, TAKA } from "@/lib/purchases/money";
import { formatDay } from "@/lib/quotations/dates";
import { plural } from "@/lib/todo/todo";
import { cn } from "@/lib/utils";
import { Field, useLeaveWarning } from "./content-form-parts";
import { FormLayout, GivenField, useFirstError } from "./form-layout";
import {
  AmountInput,
  DeleteRecord,
  FormSection,
  PickedRow,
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
  const form = useFirstError(state);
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
  const owed = round2(open.reduce((n, p) => n + p.balance, 0));
  const money = (n: number) => formatMoney(n, v.currency);
  /** Everything they're owed in this currency. */
  const payAll = () =>
    patch({
      amount: owed,
      purchases: v.purchases.map((p) =>
        p.currency === v.currency ? { ...p, applied: p.balance } : p,
      ),
    });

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
      ref={form}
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
    >
      <FormLayout
        label="Amount paid"
        figure={money(v.amount)}
        note={
          !taka && v.amountTaka
            ? `${formatPrice(v.amountTaka)} left your account`
            : null
        }
        rows={[
          v.supplier && { label: "To", value: v.supplier.label },
          { label: "Payment date", value: v.date ? formatDay(v.date) : "None" },
          { label: "Applied to purchases", value: money(used) },
          {
            label: excess < 0 ? "Applied too much" : "Advance with them",
            value: money(Math.abs(excess)),
            strong: true,
          },
        ]}
        extra={
          v.amount > 0 && open.length > 0 && !used ? (
            <p>
              Not applied to a purchase yet: {plural(open.length, "purchase")}{" "}
              will still show as unpaid.
            </p>
          ) : null
        }
        save={{ label: v.id ? "Save changes" : "Record payment" }}
        state={state}
        problem={
          excess < 0 ? `${money(-excess)} more is applied than was paid.` : null
        }
        pending={pending}
        dirty={dirty}
        disabled={excess < 0}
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
                <p data-invalid className="text-sm text-destructive">
                  {errors.supplierId}
                </p>
              ) : null}
            </div>
            <Field
              id={id("amount")}
              label={`Amount paid (${v.currency})`}
              error={errors.amount}
              hint={
                !v.amount && owed ? (
                  <button
                    type="button"
                    onClick={payAll}
                    className="text-[13px] font-medium text-primary hover:underline"
                  >
                    Pay all you owe them, {money(owed)}
                  </button>
                ) : undefined
              }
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
            {taka ? null : (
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
            <GivenField
              label="Payment number"
              value={v.id ? v.number : `${v.number}, when saved`}
            />
          </div>
        </FormSection>

        <FormSection
          title="Apply to purchases"
          description={
            !v.supplier
              ? "Pick the supplier to see their unpaid purchases."
              : open.length
                ? `${plural(open.length, "purchase")} not fully paid, ${money(owed)} in total.`
                : `Nothing to pay${taka ? "" : ` in ${v.currency}`}: the whole amount is kept as an advance.`
          }
          actions={
            open.length && !loading ? (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={autoApply}
                  disabled={!v.amount}
                  className={btn}
                >
                  Apply oldest first
                </button>
                {used ? (
                  <button
                    type="button"
                    onClick={() =>
                      patch({
                        purchases: v.purchases.map((p) => ({
                          ...p,
                          applied: 0,
                        })),
                      })
                    }
                    className={btn}
                  >
                    Clear
                  </button>
                ) : null}
              </div>
            ) : null
          }
        >
          {loading ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Loading purchases…
            </p>
          ) : open.length ? (
            <ul className="-mx-3 -my-2">
              {open.map((p) => {
                const late = Boolean(p.dueDate && v.date && p.dueDate < v.date);
                const full = p.applied === p.balance;
                return (
                  <li
                    key={p.id}
                    className={cn(
                      "flex flex-wrap items-center gap-x-4 gap-y-2.5 rounded-xl px-3 py-3 transition-colors",
                      p.applied ? "bg-primary/[0.04]" : "hover:bg-[#f9f7f7]",
                    )}
                  >
                    <div className="min-w-0 flex-1 basis-52">
                      <p className="flex flex-wrap items-baseline justify-between gap-x-4 text-sm font-semibold tabular-nums">
                        <a
                          href={`/admin/purchases/${p.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:text-primary hover:underline"
                        >
                          {p.number}
                        </a>
                        <span>{money(p.balance)}</span>
                      </p>
                      <p className="mt-0.5 flex flex-wrap justify-between gap-x-4 text-[13px] text-muted-foreground tabular-nums">
                        <span>
                          {p.dueDate ? (
                            <span
                              className={cn(late && "font-medium text-red-700")}
                            >
                              {late ? "Was due" : "Pay by"}{" "}
                              {formatDay(p.dueDate)}
                            </span>
                          ) : (
                            `Ordered ${formatDay(p.orderDate)}`
                          )}
                          {p.billNumber
                            ? ` · bill ${p.billNumber}`
                            : " · no bill yet"}
                        </span>
                        <span>
                          {p.balance === p.total
                            ? "Nothing paid yet"
                            : `left of ${money(p.total)}`}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2 max-sm:w-full">
                      <button
                        type="button"
                        onClick={() => setApplied(p.id, full ? 0 : p.balance)}
                        aria-pressed={full}
                        className={cn(
                          btn,
                          "h-10 w-24",
                          full &&
                            "border-primary/40 bg-primary/[0.09] text-primary hover:bg-primary/[0.09]",
                        )}
                      >
                        {full ? "All of it" : "Pay all"}
                      </button>
                      <AmountInput
                        aria-label={`Payment for ${p.number}`}
                        value={p.applied}
                        onChange={(n) => setApplied(p.id, n)}
                        className="sm:w-36 max-sm:flex-1"
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">
              {v.supplier
                ? "It stays with them until you apply it to a purchase or they pay it back."
                : "Nothing to show yet."}
            </p>
          )}
          {others && !loading ? (
            <p className="mt-3 text-[13px] text-muted-foreground">
              {others} more to pay in another currency. Record a separate
              payment for {others === 1 ? "it" : "those"}.
            </p>
          ) : null}
          {errors.allocations ? (
            <p data-invalid className="mt-3 text-sm text-destructive">
              {errors.allocations}
            </p>
          ) : null}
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
      </FormLayout>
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
      Delete payment <span className="font-semibold">{number}</span>?
      {purchases.length
        ? ` ${purchases.join(", ")} will show as unpaid again.`
        : ""}{" "}
      This can&apos;t be undone.
    </DeleteRecord>
  );
}
