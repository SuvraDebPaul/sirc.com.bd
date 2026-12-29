// src/components/admin/sales/payment-form.tsx
// Record Payment, Zoho style: who paid, how much, when and how, which account it went
// into, and how it's split across their unpaid invoices. Anything not applied is kept as an
// advance for later invoices.
"use client";

import { useState } from "react";
import { ApplySection } from "@/components/admin/shared/forms/apply-section";
import {
  AccountField,
  AmountField,
  ModeField,
} from "@/components/admin/shared/forms/choice-fields";
import {
  AreaField,
  Field,
  GivenField,
  SelectField,
  TextField,
} from "@/components/admin/shared/forms/fields";
import { FormSection } from "@/components/admin/shared/forms/form-section";
import {
  RecordForm,
  useRecordForm,
} from "@/components/admin/shared/forms/record-form";
import {
  customerPoChoices,
  openInvoicesFor,
  savePayment,
} from "@/lib/admin/sales/payment-actions";
import { formatPrice } from "@/lib/catalog/format";
import { formatDay } from "@/lib/dates";
import type {
  OpenInvoice,
  PaymentFormValues,
  PoChoice,
} from "@/lib/payments/form";
import { takaInWords } from "@/lib/quotations/totals";
import { plural } from "@/lib/todo/todo";
import { CustomerPicker } from "./customer-picker";

export function PaymentForm({ initial }: { initial: PaymentFormValues }) {
  const form = useRecordForm(initial, savePayment);
  const { id, v, patch, set, errors } = form;

  const [loadingInvoices, setLoadingInvoices] = useState(false);
  const [notLoaded, setNotLoaded] = useState(false);

  const pickCustomer = async (c: { id: string; label: string }) => {
    patch({
      customer: c,
      invoices: [],
      poId: null,
      pos: [],
    });
    setLoadingInvoices(true);
    setNotLoaded(false);
    try {
      const [invoices, pos]: [OpenInvoice[], PoChoice[]] = await Promise.all([
        openInvoicesFor(c.id, v.id),
        customerPoChoices(c.id),
      ]);
      patch((prev) => (prev.customer?.id === c.id ? { invoices, pos } : {}));
    } catch {
      setNotLoaded(true);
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
    patch((prev) => ({
      amount: owed,
      invoices: prev.invoices.map((i) => ({ ...i, applied: i.balance })),
    }));
  };

  return (
    <RecordForm
      form={form}
      onSubmit={() => {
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
        form.submit(payload);
      }}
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
            Not applied to an invoice yet: {plural(open, "invoice")} will still
            show as unpaid.
          </p>
        ) : null
      }
      save={{ label: v.id ? "Save changes" : "Record payment" }}
      problem={
        excess < 0
          ? `${formatPrice(-excess)} more is applied than was received.`
          : notLoaded
            ? "Their open invoices couldn't be loaded. Choose the customer again."
            : null
      }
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
                  patch({
                    customer: null,
                    invoices: [],
                    poId: null,
                    pos: [],
                  });
                }}
                footer="Payments are recorded against customers on file."
              />
            </Field>
          </div>
          <AmountField
            {...form.amount("amount")}
            label="Amount received (৳)"
            decimals={0}
            main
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
          />
          <TextField {...form.bind("date")} label="Payment date" type="date" />
          <ModeField {...form.bind("mode")} modes={v.modes} />
          <AccountField
            {...form.choice("accountId")}
            label="Deposit to"
            accounts={v.accounts}
          />
          <TextField
            {...form.bind("reference")}
            label="Reference"
            hint="Cheque, transfer or transaction number."
            maxLength={80}
            autoComplete="off"
          />
          <GivenField
            label="Receipt number"
            value={v.id ? v.number : `${v.number}, when saved`}
          />
          {v.pos.length ? (
            <SelectField
              {...form.choice("poId")}
              label="Advance against PO (optional)"
              hint="For money received before the invoice. Payments applied to an invoice show its PO on their own."
              wide
            >
              <option value="">Not against a PO</option>
              {v.pos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </SelectField>
          ) : null}
        </div>
      </FormSection>

      <ApplySection
        title="Apply to invoices"
        description={
          v.customer
            ? open
              ? `${plural(open, "unpaid invoice")}, ${formatPrice(owed)} owed.`
              : "This customer has no unpaid invoices: the whole amount is kept as an advance."
            : "Pick the customer to see their unpaid invoices."
        }
        loading={loadingInvoices && "invoices"}
        rows={v.invoices.map((i) => {
          const late = Boolean(v.date) && i.dueDate < v.date;
          return {
            ...i,
            href: `/admin/invoices/${i.id}`,
            when: `${late ? "Was due" : "Due"} ${formatDay(i.dueDate)}`,
            late,
            note: i.poNumber ? `PO ${i.poNumber}` : undefined,
          };
        })}
        amount={v.amount}
        money={formatPrice}
        decimals={0}
        empty={
          v.customer
            ? "It stays on their account until you apply it to an invoice or pay it back."
            : "Nothing to show yet."
        }
        error={errors.allocations}
        onApply={(amounts) =>
          set(
            "invoices",
            v.invoices.map((i) => ({
              ...i,
              applied: amounts.get(i.id) ?? i.applied,
            })),
          )
        }
      />

      <FormSection
        title="Kept back"
        description="Only if the bank or the customer took something off. The customer is still credited the full amount."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <AmountField
            {...form.amount("bankCharges")}
            label="Bank charges (৳)"
            decimals={0}
            hint="Deducted by the bank."
          />
          <AmountField
            {...form.amount("taxDeducted")}
            label="VAT and AIT kept back (৳)"
            decimals={0}
            hint="Deducted at source by the customer, who pays it to the government for you."
          />
        </div>
      </FormSection>

      <FormSection title="Notes">
        <AreaField
          {...form.bind("notes")}
          label="Notes (printed on the money receipt)"
          rows={3}
          maxLength={1000}
        />
      </FormSection>
    </RecordForm>
  );
}
