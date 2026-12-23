// src/components/admin/payment-form.tsx
// Record Payment, Zoho style: who paid, how much, when and how, which account it went
// into, and how it's split across their unpaid invoices. Anything not applied is kept as an
// advance for later invoices.
"use client";

import { Check, Loader2, Sparkles, X } from "lucide-react";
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
import { cn } from "@/lib/utils";
import { Field, useLeaveWarning } from "./content-form-parts";
import { CustomerPicker } from "./quotation-form";
import { area, btn, card, cardHeader, input, primary } from "./styles";

/** Whole taka from a text box ("12,500" → 12500). */
const takaOf = (text: string) => {
  const n = Number.parseInt(text.replace(/[^\d]/g, ""), 10);
  return Number.isFinite(n) ? n : 0;
};

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn(card, "overflow-hidden")}>
      <div className={cn(cardHeader, "rounded-t-2xl")}>
        <div>
          <h2 className="font-heading text-base font-semibold">{title}</h2>
          {description ? (
            <p className="text-sm text-muted-foreground">{description}</p>
          ) : null}
        </div>
      </div>
      <div className="p-5 sm:p-6">{children}</div>
    </section>
  );
}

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

  return (
    <form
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
      className="space-y-6"
    >
      <Section title="Payment">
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
              v.amount
                ? takaInWords(v.amount)
                : "What it counts for on their invoices, before anything below is taken off."
            }
          >
            <input
              id={id("amount")}
              inputMode="numeric"
              value={v.amount ? v.amount.toLocaleString("en-US") : ""}
              onChange={(e) => set("amount", takaOf(e.target.value))}
              aria-invalid={Boolean(errors.amount)}
              className={cn(input, "text-base font-semibold tabular-nums")}
              placeholder="0"
            />
          </Field>
          <Field
            id={id("bankCharges")}
            label="Bank charges, if any (৳)"
            error={errors.bankCharges}
            hint="Deducted by the bank; the customer is still credited the full amount."
          >
            <input
              id={id("bankCharges")}
              inputMode="numeric"
              value={v.bankCharges ? v.bankCharges.toLocaleString("en-US") : ""}
              onChange={(e) => set("bankCharges", takaOf(e.target.value))}
              className={cn(input, "tabular-nums")}
              placeholder="0"
            />
          </Field>
          <Field
            id={id("taxDeducted")}
            label="VAT and AIT kept back, if any (৳)"
            error={errors.taxDeducted}
            hint="Deducted at source by the customer, who pays it to the government for you. They're still credited the full amount."
          >
            <input
              id={id("taxDeducted")}
              inputMode="numeric"
              value={v.taxDeducted ? v.taxDeducted.toLocaleString("en-US") : ""}
              onChange={(e) => set("taxDeducted", takaOf(e.target.value))}
              aria-invalid={Boolean(errors.taxDeducted)}
              className={cn(input, "tabular-nums")}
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
          <div className="grid content-start gap-1.5">
            <span className="text-sm font-medium">Receipt#</span>
            <p className="flex h-10 items-center rounded-lg border bg-muted/40 px-3 font-mono text-sm text-muted-foreground">
              {v.number}
              {v.id ? "" : " (on save)"}
            </p>
          </div>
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
          <div className="sm:col-span-2">
            <Field
              id={id("reference")}
              label="Reference#"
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
          </div>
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
      </Section>

      <Section
        title="Apply to invoices"
        description={
          v.customer
            ? v.invoices.length
              ? `${v.invoices.length} unpaid ${v.invoices.length === 1 ? "invoice" : "invoices"}, ${formatPrice(owed)} owed.`
              : "This customer has no unpaid invoices: the whole amount is kept as an advance."
            : "Pick the customer to see their unpaid invoices."
        }
      >
        {loadingInvoices ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            Loading invoices…
          </p>
        ) : v.invoices.length ? (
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
                  set(
                    "invoices",
                    v.invoices.map((i) => ({ ...i, applied: 0 })),
                  )
                }
                className={btn}
              >
                <X className="size-4" aria-hidden="true" />
                Clear applied amounts
              </button>
            </div>
            <div className="overflow-x-auto rounded-xl border">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 text-left text-xs text-muted-foreground uppercase">
                  <tr>
                    <th className="px-3 py-2 font-medium">Date</th>
                    <th className="px-3 py-2 font-medium">Invoice#</th>
                    <th className="px-3 py-2 font-medium">Due</th>
                    <th className="px-3 py-2 text-right font-medium">Amount</th>
                    <th className="px-3 py-2 text-right font-medium">
                      Amount due
                    </th>
                    <th className="w-40 px-3 py-2 text-right font-medium">
                      Payment
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {v.invoices.map((i) => (
                    <tr key={i.id}>
                      <td className="px-3 py-2 whitespace-nowrap text-muted-foreground">
                        {formatDay(i.invoiceDate)}
                      </td>
                      <td className="px-3 py-2 font-mono text-[13px] font-semibold">
                        {i.number}
                        {i.poNumber ? (
                          <span className="block font-sans text-xs font-normal text-muted-foreground">
                            PO {i.poNumber}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap text-muted-foreground">
                        {formatDay(i.dueDate)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatPrice(i.total)}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">
                        {formatPrice(i.balance)}
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setApplied(i.id, i.balance)}
                            className="text-xs font-medium text-primary hover:underline"
                            title="Pay this invoice in full"
                          >
                            Full
                          </button>
                          <input
                            aria-label={`Payment for ${i.number}`}
                            inputMode="numeric"
                            value={
                              i.applied ? i.applied.toLocaleString("en-US") : ""
                            }
                            onChange={(e) =>
                              setApplied(i.id, takaOf(e.target.value))
                            }
                            placeholder="0"
                            className={cn(
                              input,
                              "h-9 w-28 text-right tabular-nums",
                            )}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {errors.allocations ? (
              <p className="text-sm text-destructive">{errors.allocations}</p>
            ) : null}
          </div>
        ) : null}

        <dl className="mt-5 ml-auto max-w-sm space-y-1.5 rounded-xl border bg-muted/20 p-4 text-sm">
          {v.bankCharges || v.taxDeducted ? (
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">Goes into the account</dt>
              <dd className="tabular-nums">
                {formatPrice(
                  Math.max(0, v.amount - v.bankCharges - v.taxDeducted),
                )}
              </dd>
            </div>
          ) : null}
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">Amount received</dt>
            <dd className="tabular-nums">{formatPrice(v.amount)}</dd>
          </div>
          <div className="flex justify-between gap-4">
            <dt className="text-muted-foreground">Applied to invoices</dt>
            <dd className="tabular-nums">{formatPrice(used)}</dd>
          </div>
          <div
            className={cn(
              "flex justify-between gap-4 border-t pt-1.5 font-semibold",
              excess < 0 && "text-destructive",
            )}
          >
            <dt>
              {excess < 0 ? "Applied more than received" : "Kept as advance"}
            </dt>
            <dd className="tabular-nums">{formatPrice(Math.abs(excess))}</dd>
          </div>
        </dl>
      </Section>

      <Section title="Notes">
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
      </Section>

      <div className="sticky bottom-4 z-20">
        <div
          className={cn(
            "flex flex-wrap items-center gap-3 rounded-2xl border bg-background/95 px-4 py-3 shadow-lg backdrop-blur sm:px-5",
            dirty && "border-amber-500/40",
          )}
        >
          <div className="mr-auto min-w-0 text-sm">
            {state.error && !pending ? (
              <p role="alert" className="text-destructive">
                {state.error}
              </p>
            ) : (
              <p className="text-muted-foreground">
                <span className="font-semibold text-foreground tabular-nums">
                  {formatPrice(v.amount)}
                </span>
                {v.customer ? ` from ${v.customer.label}` : ""}
                {dirty ? " · unsaved changes" : ""}
              </p>
            )}
          </div>
          <button
            type="submit"
            disabled={pending || excess < 0}
            className={primary}
          >
            {pending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Check className="size-4" aria-hidden="true" />
            )}
            {pending ? "Saving…" : v.id ? "Save changes" : "Record payment"}
          </button>
        </div>
      </div>
    </form>
  );
}
