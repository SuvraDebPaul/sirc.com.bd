// src/components/admin/purchases/expense-form.tsx
// Record an expense: what for, how much, from which account, with a photo of the receipt.
// It can be a running cost, an import cost of a purchase, or spent on one deal.
"use client";

import { ShoppingBag, ShoppingCart } from "lucide-react";
import { type ReactNode, useState } from "react";
import { DeleteRecord } from "@/components/admin/shared/delete-record";
import {
  AccountField,
  AmountField,
  ModeField,
  RadioCards,
} from "@/components/admin/shared/forms/choice-fields";
import {
  AreaField,
  GivenField,
  SelectField,
  TextField,
} from "@/components/admin/shared/forms/fields";
import { FormSection } from "@/components/admin/shared/forms/form-section";
import {
  PrivateFilePicker,
  usePrivateFile,
} from "@/components/admin/shared/forms/private-file";
import {
  RecordForm,
  useRecordForm,
} from "@/components/admin/shared/forms/record-form";
import {
  PickedRow,
  SearchPicker,
} from "@/components/admin/shared/forms/search-picker";
import {
  deleteExpense,
  getReceiptTicket,
  saveExpense,
  searchExpenseLinks,
} from "@/lib/admin/purchases/expense-actions";
import { formatPrice } from "@/lib/catalog/format";
import { formatDay } from "@/lib/dates";
import type { ExpenseFormValues } from "@/lib/purchases/form";
import { takaInWords } from "@/lib/quotations/totals";

type LinkType = "purchase" | "order";
const searchFor = {
  purchase: (q: string) => searchExpenseLinks("purchase", q),
  order: (q: string) => searchExpenseLinks("order", q),
};

const purposes: { value: LinkType | null; label: string; hint: string }[] = [
  {
    value: null,
    label: "Running the business",
    hint: "Rent, salary, bills, supplies",
  },
  {
    value: "purchase",
    label: "An import cost",
    hint: "Freight, duty, C&F on one purchase",
  },
  {
    value: "order",
    label: "One deal",
    hint: "Transport or installation for a sales order",
  },
];

export function ExpenseForm({
  initial,
  children,
}: {
  initial: ExpenseFormValues;
  /** Under the form's own sections. */
  children?: ReactNode;
}) {
  const form = useRecordForm(initial, saveExpense);
  const { id, v, patch, errors } = form;

  const [purpose, setPurpose] = useState<LinkType | null>(
    initial.link?.type ?? null,
  );

  const [noLink, setNoLink] = useState(false);
  const upload = usePrivateFile(getReceiptTicket, "receiptFile");

  const link = v.link?.type === purpose ? v.link : null;
  const linkError = noLink
    ? purpose === "purchase"
      ? "Pick the purchase, or choose another purpose"
      : "Pick the sales order, or choose another purpose"
    : errors.link;

  const account = v.accounts.find((a) => a.id === v.accountId)?.name;

  return (
    <RecordForm
      form={form}
      onSubmit={() => {
        // Not guessed as a running cost: the money was for something specific
        if (purpose && !link) return setNoLink(true);
        form.submit(
          {
            id: v.id,
            date: v.date,
            category: v.category,
            amount: v.amount,
            mode: v.mode,
            accountId: v.accountId,
            payee: v.payee,
            reference: v.reference,
            notes: v.notes,
            link: link && { type: link.type, id: link.id },
          },
          upload.addTo,
        );
      }}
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
      problem={noLink ? "Say what the money was for." : null}
      pending={form.pending || Boolean(upload.status)}
    >
      <FormSection title="What was it for?">
        <div className="space-y-4">
          <fieldset>
            <legend className="sr-only">Purpose</legend>
            <RadioCards<LinkType | null>
              name={id("purpose")}
              value={purpose}
              options={purposes}
              onPick={(type) => {
                setPurpose(type);
                setNoLink(false);
                form.touch();
              }}
              className="sm:grid-cols-3"
            />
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
          <SelectField
            {...form.bind("category")}
            label="Category"
            hint="The list is in Settings."
          >
            <option value="">Pick a category</option>
            {v.categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </SelectField>
          <AmountField
            {...form.amount("amount")}
            label="Amount (৳)"
            decimals={0}
            max={1_000_000_000}
            main
          />
          <TextField {...form.bind("date")} label="Date" type="date" />
          <TextField
            {...form.bind("payee")}
            label="Paid to (optional)"
            maxLength={120}
            autoComplete="off"
            placeholder="e.g. the C&F agent or landlord"
          />
          <ModeField {...form.bind("mode")} modes={v.modes} />
          <AccountField
            {...form.choice("accountId")}
            label="Paid from"
            accounts={v.accounts}
          />
          <TextField
            {...form.bind("reference")}
            label="Reference (optional)"
            hint="Bill, challan, cheque or transaction number."
            maxLength={80}
            autoComplete="off"
          />
          <GivenField
            label="Expense number"
            value={v.id ? v.number : `${v.number}, when saved`}
          />
          <AreaField
            {...form.bind("notes")}
            label="Notes"
            wide
            rows={2}
            maxLength={1000}
          />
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
    </RecordForm>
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
