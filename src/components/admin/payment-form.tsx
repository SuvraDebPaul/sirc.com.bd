// src/components/admin/payment-form.tsx
// Record Payment, Zoho style: who paid, how much, when and how, which account it went
// into, and how it's split across their unpaid invoices. Anything not applied is kept as an
// advance for later invoices.
"use client";

import { Loader2 } from "lucide-react";
import { startTransition, useActionState, useId, useState } from "react";
import type { DocSaveState } from "@/lib/admin/document-input";
import {
  customerPoChoices,
  openInvoicesFor,
  savePayment,
} from "@/lib/admin/payment-actions";
import { formatPrice } from "@/lib/catalog/format";
import type {
  OpenInvoice,
  PaymentFormValues,
  PoChoice,
} from "@/lib/payments/form";
import { formatDay } from "@/lib/quotations/dates";
import { takaInWords } from "@/lib/quotations/totals";
import { plural } from "@/lib/todo/todo";
import { cn } from "@/lib/utils";
import { Field, useLeaveWarning } from "./content-form-parts";
import { FormLayout, GivenField, useFirstError } from "./form-layout";
import { FormSection } from "./purchase-parts";
import { CustomerPicker } from "./quotation-form";
import { area, btn, input } from "./styles";

/** Whole taka from a text box ("12,500" → 12500). */
const takaOf = (text: string) => {
  const n = Number.parseInt(text.replace(/[^\d]/g, ""), 10);
  return Number.isFinite(n) ? n : 0;
};

export function PaymentForm({ initial }: { initial: PaymentFormValues }) {
  const uid = useId();
  const id = (n: string) => `${uid}-${n}`;
  const [v, setV] = useState(initial);
  const [dirty, setDirty] = useState(false);
  const [loadingInvoices, setLoadingInvoices] = useState(false);
  const [state, action, pending] = useActionState<DocSaveState, FormData>(
    savePayment,
    {},
  );
  const errors = state.fieldErrors ?? {};
  const form = useFirstError(state);
  useLeaveWarning(dirty && !pending);
  const [lastState, setLastState] = useState(state);
  if (state !== lastState) {
    setLastState(state);
    if (state.error) setDirty(true);
  }

  const set = <K extends keyof PaymentFormValues>(
    key: K,
    value: PaymentFormValues[K],
  ) => {
    setV((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  };
  const setApplied = (invoiceId: string, amount: number) =>
    set(
      "invoices",
      v.invoices.map((i) =>
        i.id === invoiceId
          ? { ...i, applied: Math.min(Math.max(0, amount), i.balance) }
          : i,
      ),
    );
  /** Applies the amount received to the oldest invoices first. */
  const autoApply = () => {
    let left = v.amount;
    set(
      "invoices",
      v.invoices.map((i) => {
        const applied = Math.min(left, i.balance);
        left -= applied;
        return { ...i, applied };
      }),
    );
  };

  const pickCustomer = async (c: { id: string; label: string }) => {
    setV((prev) => ({
      ...prev,
      customer: c,
      invoices: [],
      poId: null,
      pos: [],
    }));
    setDirty(true);
    setLoadingInvoices(true);
    try {
      const [invoices, pos]: [OpenInvoice[], PoChoice[]] = await Promise.all([
        openInvoicesFor(c.id, v.id),
        customerPoChoices(c.id),
      ]);
      setV((prev) =>
        prev.customer?.id === c.id ? { ...prev, invoices, pos } : prev,
      );
    } finally {
      setLoadingInvoices(false);
    }
  };

  const used = v.invoices.reduce((n, i) => n + i.applied, 0);
  const excess = v.amount - used;
  const owed = v.invoices.reduce((n, i) => n + i.balance, 0);
  const open = v.invoices.length;
  /** They paid everything they owe. */
  const payAll = () => {
    setV((prev) => ({
      ...prev,
      amount: owed,
      invoices: prev.invoices.map((i) => ({ ...i, applied: i.balance })),
    }));
    setDirty(true);
  };

  return (
    <form
      ref={form}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const payload = {
          id: v.id,
          customerId: v.customer?.id ?? "",
          date: v.date,
          amount: v.amount,
          bankCharges: v.bankCharges,
          taxDeducted: v.taxDeducted,
          mode: v.mode,
          accountId: v.accountId,
          reference: v.reference,
          notes: v.notes,
          poId: v.poId,
          allocations: v.invoices
            .filter((i) => i.applied > 0)
            .map((i) => ({ invoiceId: i.id, amount: i.applied })),
        };
        const data = new FormData();
        data.set("payload", JSON.stringify(payload));
        setDirty(false);
        startTransition(() => action(data));
      }}
    >
      <FormLayout
        label="Amount received"
        figure={formatPrice(v.amount)}
        note={v.amount ? takaInWords(v.amount) : null}
        rows={[
          v.customer && { label: "From", value: v.customer.label },
          { label: "Payment date", value: v.date ? formatDay(v.date) : "None" },
          (v.bankCharges > 0 || v.taxDeducted > 0) && {
            label: "Goes into the account",
            value: formatPrice(
              Math.max(0, v.amount - v.bankCharges - v.taxDeducted),
            ),
          },
          { label: "Applied to invoices", value: formatPrice(used) },
          {
            label: excess < 0 ? "Applied too much" : "Kept as advance",
            value: formatPrice(Math.abs(excess)),
            strong: true,
          },
        ]}
        extra={
          v.amount > 0 && open > 0 && !used ? (
            <p>
              Not applied to an invoice yet: {plural(open, "invoice")} will
              still show as unpaid.
            </p>
          ) : null
        }
        save={{ label: v.id ? "Save changes" : "Record payment" }}
        state={state}
        problem={
          excess < 0
            ? `${formatPrice(-excess)} more is applied than was received.`
            : null
        }
        pending={pending}
        dirty={dirty}
        disabled={excess < 0}
      >
        <FormSection title="Payment">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field
                id={id("customer")}
                label="Customer"
                error={errors.customerId}
              >
                <CustomerPicker
                  picked={v.customer}
                  onPick={(c) => pickCustomer({ id: c.id, label: c.label })}
                  onClear={() => {
                    setV((prev) => ({
                      ...prev,
                      customer: null,
                      invoices: [],
                      poId: null,
                      pos: [],
                    }));
                    setDirty(true);
                  }}
                  footer="Payments are recorded against customers on file."
                />
              </Field>
            </div>
            <Field
              id={id("amount")}
              label="Amount received (৳)"
              error={errors.amount}
              hint={
                !v.amount && owed ? (
                  <button
                    type="button"
                    onClick={payAll}
                    className="text-[13px] font-medium text-primary hover:underline"
                  >
                    They paid all they owe, {formatPrice(owed)}
                  </button>
                ) : (
                  "What it counts for on their invoices, before bank charges and tax are taken off."
                )
              }
            >
              <input
                id={id("amount")}
                inputMode="numeric"
                value={v.amount ? v.amount.toLocaleString("en-IN") : ""}
                onChange={(e) => set("amount", takaOf(e.target.value))}
                aria-invalid={Boolean(errors.amount)}
                className={cn(input, "text-base font-semibold tabular-nums")}
                placeholder="0"
              />
            </Field>
            <Field id={id("date")} label="Payment date" error={errors.date}>
              <input
                id={id("date")}
                type="date"
                value={v.date}
                onChange={(e) => set("date", e.target.value)}
                aria-invalid={Boolean(errors.date)}
                className={input}
              />
            </Field>
            <Field id={id("mode")} label="Payment mode" error={errors.mode}>
              <select
                id={id("mode")}
                value={v.mode}
                onChange={(e) => set("mode", e.target.value)}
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
              label="Deposit to"
              error={errors.accountId}
              hint="Accounts are managed in Settings."
            >
              <select
                id={id("accountId")}
                value={v.accountId ?? ""}
                onChange={(e) => set("accountId", e.target.value || null)}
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
              hint="Cheque, transfer or transaction number."
            >
              <input
                id={id("reference")}
                value={v.reference}
                maxLength={80}
                autoComplete="off"
                onChange={(e) => set("reference", e.target.value)}
                className={input}
              />
            </Field>
            <GivenField
              label="Receipt number"
              value={v.id ? v.number : `${v.number}, when saved`}
            />
            {v.pos.length ? (
              <div className="sm:col-span-2">
                <Field
                  id={id("poId")}
                  label="Advance against PO (optional)"
                  error={errors.poId}
                  hint="For money received before the invoice. Payments applied to an invoice show its PO on their own."
                >
                  <select
                    id={id("poId")}
                    value={v.poId ?? ""}
                    onChange={(e) => set("poId", e.target.value || null)}
                    className={input}
                  >
                    <option value="">Not against a PO</option>
                    {v.pos.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
            ) : null}
          </div>
        </FormSection>

        <FormSection
          title="Apply to invoices"
          description={
            v.customer
              ? open
                ? `${plural(open, "unpaid invoice")}, ${formatPrice(owed)} owed.`
                : "This customer has no unpaid invoices: the whole amount is kept as an advance."
              : "Pick the customer to see their unpaid invoices."
          }
          actions={
            open && !loadingInvoices ? (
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
                      set(
                        "invoices",
                        v.invoices.map((i) => ({ ...i, applied: 0 })),
                      )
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
          {loadingInvoices ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Loading invoices…
            </p>
          ) : open ? (
            <ul className="-mx-3 -my-2">
              {v.invoices.map((i) => {
                const late = Boolean(v.date) && i.dueDate < v.date;
                const full = i.applied === i.balance;
                return (
                  <li
                    key={i.id}
                    className={cn(
                      "flex flex-wrap items-center gap-x-4 gap-y-2.5 rounded-xl px-3 py-3 transition-colors",
                      i.applied ? "bg-primary/[0.04]" : "hover:bg-[#f9f7f7]",
                    )}
                  >
                    <div className="min-w-0 flex-1 basis-52">
                      <p className="flex flex-wrap items-baseline justify-between gap-x-4 text-sm font-semibold tabular-nums">
                        <a
                          href={`/admin/invoices/${i.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="hover:text-primary hover:underline"
                        >
                          {i.number}
                        </a>
                        <span>{formatPrice(i.balance)}</span>
                      </p>
                      <p className="mt-0.5 flex flex-wrap justify-between gap-x-4 text-[13px] text-muted-foreground tabular-nums">
                        <span>
                          <span
                            className={cn(late && "font-medium text-red-700")}
                          >
                            {late ? "Was due" : "Due"} {formatDay(i.dueDate)}
                          </span>
                          {i.poNumber ? ` · PO ${i.poNumber}` : ""}
                        </span>
                        <span>
                          {i.balance === i.total
                            ? "Nothing paid yet"
                            : `left of ${formatPrice(i.total)}`}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2 max-sm:w-full">
                      <button
                        type="button"
                        onClick={() => setApplied(i.id, full ? 0 : i.balance)}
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
                      <input
                        aria-label={`Payment for ${i.number}`}
                        inputMode="numeric"
                        value={
                          i.applied ? i.applied.toLocaleString("en-IN") : ""
                        }
                        onChange={(e) =>
                          setApplied(i.id, takaOf(e.target.value))
                        }
                        placeholder="0"
                        className={cn(
                          input,
                          "text-right tabular-nums sm:w-36 max-sm:flex-1",
                        )}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">
              {v.customer
                ? "It stays on their account until you apply it to an invoice or pay it back."
                : "Nothing to show yet."}
            </p>
          )}
          {errors.allocations ? (
            <p data-invalid className="mt-3 text-sm text-destructive">
              {errors.allocations}
            </p>
          ) : null}
        </FormSection>

        <FormSection
          title="Kept back"
          description="Only if the bank or the customer took something off. The customer is still credited the full amount."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              id={id("bankCharges")}
              label="Bank charges (৳)"
              error={errors.bankCharges}
              hint="Deducted by the bank."
            >
              <input
                id={id("bankCharges")}
                inputMode="numeric"
                value={
                  v.bankCharges ? v.bankCharges.toLocaleString("en-IN") : ""
                }
                onChange={(e) => set("bankCharges", takaOf(e.target.value))}
                className={cn(input, "tabular-nums")}
                placeholder="0"
              />
            </Field>
            <Field
              id={id("taxDeducted")}
              label="VAT and AIT kept back (৳)"
              error={errors.taxDeducted}
              hint="Deducted at source by the customer, who pays it to the government for you."
            >
              <input
                id={id("taxDeducted")}
                inputMode="numeric"
                value={
                  v.taxDeducted ? v.taxDeducted.toLocaleString("en-IN") : ""
                }
                onChange={(e) => set("taxDeducted", takaOf(e.target.value))}
                aria-invalid={Boolean(errors.taxDeducted)}
                className={cn(input, "tabular-nums")}
                placeholder="0"
              />
            </Field>
          </div>
        </FormSection>

        <FormSection title="Notes">
          <Field
            id={id("notes")}
            label="Notes (printed on the money receipt)"
            error={errors.notes}
          >
            <textarea
              id={id("notes")}
              rows={3}
              maxLength={1000}
              value={v.notes}
              onChange={(e) => set("notes", e.target.value)}
              className={area}
            />
          </Field>
        </FormSection>
      </FormLayout>
    </form>
  );
}
