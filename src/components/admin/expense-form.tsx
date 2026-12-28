// src/components/admin/expense-form.tsx
// Record an expense: what for, how much, from which account, with a photo of the receipt.
// It can be a running cost, an import cost of a purchase, or spent on one deal.
"use client";

import { ShoppingBag, ShoppingCart } from "lucide-react";
import {
  type ReactNode,
  startTransition,
  useActionState,
  useId,
  useState,
} from "react";
import type { DocSaveState } from "@/lib/admin/document-input";
import {
  deleteExpense,
  getReceiptTicket,
  saveExpense,
  searchExpenseLinks,
} from "@/lib/admin/expense-actions";
import { formatPrice } from "@/lib/catalog/format";
import type { ExpenseFormValues } from "@/lib/purchases/form";
import { formatDay } from "@/lib/quotations/dates";
import { takaInWords } from "@/lib/quotations/totals";
import { cn } from "@/lib/utils";
import { Field, useLeaveWarning } from "./content-form-parts";
import { FormLayout, GivenField, useFirstError } from "./form-layout";
import { PrivateFilePicker, usePrivateFile } from "./private-file";
import {
  AmountInput,
  DeleteRecord,
  FormSection,
  PickedRow,
  SearchPicker,
} from "./purchase-parts";
import { area, input } from "./styles";

type LinkType = "purchase" | "order";
const searchFor = {
  purchase: (q: string) => searchExpenseLinks("purchase", q),
  order: (q: string) => searchExpenseLinks("order", q),
};

const purposes: [LinkType | null, string, string][] = [
  [null, "Running the business", "Rent, salary, bills, supplies"],
  ["purchase", "An import cost", "Freight, duty, C&F on one purchase"],
  ["order", "One deal", "Transport or installation for a sales order"],
];

export function ExpenseForm({
  initial,
  children,
}: {
  initial: ExpenseFormValues;
  /** Under the form's own sections. */
  children?: ReactNode;
}) {
  const uid = useId();
  const id = (n: string) => `${uid}-${n}`;
  const [v, setV] = useState(initial);
  const [purpose, setPurpose] = useState<LinkType | null>(
    initial.link?.type ?? null,
  );
  const [dirty, setDirty] = useState(false);
  const [noLink, setNoLink] = useState(false);
  const upload = usePrivateFile(getReceiptTicket, "receiptFile");
  const [state, action, pending] = useActionState<DocSaveState, FormData>(
    saveExpense,
    {},
  );
  const errors = state.fieldErrors ?? {};
  const form = useFirstError(state);
  const busy = pending || Boolean(upload.status);
  useLeaveWarning(dirty && !busy);
  const [last, setLast] = useState(state);
  if (state !== last) {
    setLast(state);
    if (state.error) setDirty(true);
  }
  const patch = (p: Partial<ExpenseFormValues>) => {
    setV((prev) => ({ ...prev, ...p }));
    setDirty(true);
  };
  const link = v.link?.type === purpose ? v.link : null;
  const linkError = noLink
    ? purpose === "purchase"
      ? "Pick the purchase, or choose another purpose"
      : "Pick the sales order, or choose another purpose"
    : errors.link;

  const account = v.accounts.find((a) => a.id === v.accountId)?.name;

  return (
    <form
      ref={form}
      noValidate
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        // Not guessed as a running cost: the money was for something specific
        if (purpose && !link) return setNoLink(true);
        const { id: expenseId, date, category, amount, mode, accountId } = v;
        const data = new FormData();
        data.set(
          "payload",
          JSON.stringify({
            id: expenseId,
            date,
            category,
            amount,
            mode,
            accountId,
            payee: v.payee,
            reference: v.reference,
            notes: v.notes,
            link: link && { type: link.type, id: link.id },
          }),
        );
        if (!(await upload.addTo(data))) return;
        setDirty(false);
        startTransition(() => action(data));
      }}
    >
      <FormLayout
        label="Amount spent"
        figure={formatPrice(v.amount)}
        note={v.amount ? takaInWords(v.amount) : null}
        rows={[
          v.category && { label: "Category", value: v.category },
          {
            label: "For",
            value: link
              ? link.label
              : purpose === "purchase"
                ? "A purchase"
                : purpose === "order"
                  ? "A sales order"
                  : "Running the business",
          },
          { label: "Date", value: v.date ? formatDay(v.date) : "None" },
          { label: "Paid from", value: account ?? "Not recorded" },
          {
            label: "Receipt",
            value: upload.file || v.fileName ? "Attached" : "Not attached",
          },
        ]}
        save={{ label: v.id ? "Save changes" : "Record expense" }}
        state={state}
        problem={noLink ? "Say what the money was for." : null}
        pending={busy}
        dirty={dirty}
      >
        <FormSection title="What was it for?">
          <div className="space-y-4">
            <fieldset>
              <legend className="sr-only">Purpose</legend>
              <div className="grid gap-2 sm:grid-cols-3">
                {purposes.map(([type, label, hint]) => (
                  <label
                    key={label}
                    className={cn(
                      "flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-sm",
                      purpose === type
                        ? "border-primary/50 bg-primary/[0.04]"
                        : "hover:bg-muted/40",
                    )}
                  >
                    <input
                      type="radio"
                      name={id("purpose")}
                      checked={purpose === type}
                      onChange={() => {
                        setPurpose(type);
                        setNoLink(false);
                        setDirty(true);
                      }}
                      className="mt-0.5 size-4 accent-primary"
                    />
                    <span>
                      <span className="block font-medium">{label}</span>
                      <span className="block text-xs text-muted-foreground">
                        {hint}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            {purpose ? (
              <div className="space-y-1.5">
                <p className="text-sm font-medium">
                  {purpose === "purchase" ? "Purchase" : "Sales order"}
                </p>
                {link ? (
                  <PickedRow
                    icon={purpose === "purchase" ? ShoppingCart : ShoppingBag}
                    href={
                      purpose === "purchase"
                        ? `/admin/purchases/${link.id}`
                        : `/admin/orders/${link.id}`
                    }
                    label={link.label}
                    onChange={() => patch({ link: null })}
                  />
                ) : (
                  <SearchPicker
                    key={purpose}
                    search={searchFor[purpose]}
                    title={(l) => l.label}
                    onPick={(l) => {
                      patch({ link: l });
                      setNoLink(false);
                    }}
                    placeholder={
                      purpose === "purchase"
                        ? "Purchase number, supplier or bill number"
                        : "Sales order, customer or their PO number"
                    }
                    recent={
                      purpose === "purchase"
                        ? "Recent purchases"
                        : "Recent sales orders"
                    }
                    invalid={Boolean(linkError)}
                  />
                )}
                {linkError ? (
                  <p data-invalid className="text-sm text-destructive">
                    {linkError}
                  </p>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    {purpose === "purchase"
                      ? "Shared over the purchase's items, so each one shows its real cost."
                      : "Taken off this deal's profit."}
                  </p>
                )}
              </div>
            ) : null}
          </div>
        </FormSection>

        <FormSection title="Expense">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              id={id("category")}
              label="Category"
              error={errors.category}
              hint="The list is in Settings."
            >
              <select
                id={id("category")}
                value={v.category}
                onChange={(e) => patch({ category: e.target.value })}
                aria-invalid={Boolean(errors.category)}
                className={input}
              >
                <option value="">Pick a category</option>
                {v.categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </Field>
            <Field id={id("amount")} label="Amount (৳)" error={errors.amount}>
              <AmountInput
                id={id("amount")}
                decimals={0}
                max={1_000_000_000}
                value={v.amount}
                onChange={(amount) => patch({ amount })}
                aria-invalid={Boolean(errors.amount)}
                className="text-left text-base font-semibold"
              />
            </Field>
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
            <Field
              id={id("payee")}
              label="Paid to (optional)"
              error={errors.payee}
            >
              <input
                id={id("payee")}
                value={v.payee}
                maxLength={120}
                autoComplete="off"
                placeholder="e.g. the C&F agent or landlord"
                onChange={(e) => patch({ payee: e.target.value })}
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
              label="Reference (optional)"
              error={errors.reference}
              hint="Bill, challan, cheque or transaction number."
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
              label="Expense number"
              value={v.id ? v.number : `${v.number}, when saved`}
            />
            <div className="sm:col-span-2">
              <Field id={id("notes")} label="Notes" error={errors.notes}>
                <textarea
                  id={id("notes")}
                  rows={2}
                  maxLength={1000}
                  value={v.notes}
                  onChange={(e) => patch({ notes: e.target.value })}
                  className={area}
                />
              </Field>
            </div>
          </div>
        </FormSection>

        {/* The list's "Add receipt" comes here */}
        <div id="receipt" className="scroll-mt-24">
          <FormSection title="Receipt">
            <PrivateFilePicker
              label="Photo or PDF"
              upload={upload}
              current={v.fileName}
            />
          </FormSection>
        </div>

        {children}
      </FormLayout>
    </form>
  );
}

export function DeleteExpense({ id, number }: { id: string; number: string }) {
  return (
    <DeleteRecord title="Delete expense" onDelete={() => deleteExpense(id)}>
      Delete expense <span className="font-semibold">{number}</span> and its
      receipt? This can&apos;t be undone.
    </DeleteRecord>
  );
}
