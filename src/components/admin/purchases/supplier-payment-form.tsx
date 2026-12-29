// src/components/admin/purchases/supplier-payment-form.tsx
// Record a payment to a supplier: who, how much, from which account, and how it's split over
// their unpaid purchases. Anything not applied is an advance with them.
"use client";

import { useState } from "react";
import { DeleteRecord } from "@/components/admin/shared/delete-record";
import { ApplySection } from "@/components/admin/shared/forms/apply-section";
import {
  AccountField,
  AmountField,
  CurrencySelect,
  ModeField,
} from "@/components/admin/shared/forms/choice-fields";
import {
  AreaField,
  GivenField,
  TextField,
} from "@/components/admin/shared/forms/fields";
import { FormSection } from "@/components/admin/shared/forms/form-section";
import {
  RecordForm,
  useRecordForm,
} from "@/components/admin/shared/forms/record-form";
import {
  deleteSupplierPayment,
  openPurchasesFor,
  saveSupplierPayment,
} from "@/lib/admin/purchases/supplier-payment-actions";
import { formatPrice } from "@/lib/catalog/format";
import { formatDay } from "@/lib/dates";
import type {
  SupplierHit,
  SupplierPaymentFormValues,
} from "@/lib/purchases/form";
import { currencies, formatMoney, round2, TAKA } from "@/lib/purchases/money";
import { plural } from "@/lib/todo/todo";
import { SupplierPicker } from "./supplier-picker";

export function SupplierPaymentForm({
  initial,
}: {
  initial: SupplierPaymentFormValues;
}) {
  const form = useRecordForm(initial, saveSupplierPayment);
  const { v, patch, errors } = form;

  const [loading, setLoading] = useState(false);
  const [notLoaded, setNotLoaded] = useState(false);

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

  const pickSupplier = async (s: SupplierHit) => {
    patch({
      supplier: { id: s.id, label: s.name },
      currency: s.currency,
      purchases: [],
    });
    setLoading(true);
    setNotLoaded(false);
    try {
      const purchases = await openPurchasesFor(s.id, v.id);
      patch((prev) => (prev.supplier?.id === s.id ? { purchases } : {}));
    } catch {
      setNotLoaded(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <RecordForm
      form={form}
      onSubmit={() =>
        form.submit({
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
        })
      }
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
      problem={
        excess < 0
          ? `${money(-excess)} more is applied than was paid.`
          : notLoaded
            ? "Their open purchases couldn't be loaded. Choose the supplier again."
            : null
      }
      disabled={excess < 0}
    >
      <FormSection title="Payment">
        <div className="grid gap-4 sm:grid-cols-2">
          <SupplierPicker
            label="Supplier"
            picked={v.supplier}
            onPick={pickSupplier}
            error={errors.supplierId}
          />
          <AmountField
            {...form.amount("amount")}
            label={`Amount paid (${v.currency})`}
            main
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
            beside={
              <CurrencySelect
                value={v.currency}
                codes={currencies.map(([code]) => code)}
                onPick={(currency) => patch({ currency })}
              />
            }
          />
          {taka ? null : (
            <AmountField
              {...form.amount("amountTaka")}
              label="Taka that left your account"
              hint={
                v.amount && v.amountTaka
                  ? `1 ${v.currency} = ${round2(v.amountTaka / v.amount)} taka. The bank's own fees go under Expenses or import costs.`
                  : "What the bank charged for this amount, without its fees."
              }
              decimals={0}
              max={1_000_000_000}
            />
          )}
          <TextField {...form.bind("date")} label="Payment date" type="date" />
          <ModeField {...form.bind("mode")} modes={v.modes} />
          <AccountField
            {...form.choice("accountId")}
            label="Paid from"
            accounts={v.accounts}
          />
          <TextField
            {...form.bind("reference")}
            label="Reference"
            hint="Cheque, transfer, T/T or L/C number."
            maxLength={80}
            autoComplete="off"
          />
          <GivenField
            label="Payment number"
            value={v.id ? v.number : `${v.number}, when saved`}
          />
        </div>
      </FormSection>

      <ApplySection
        title="Apply to purchases"
        description={
          !v.supplier
            ? "Pick the supplier to see their unpaid purchases."
            : open.length
              ? `${plural(open.length, "purchase")} not fully paid, ${money(owed)} in total.`
              : `Nothing to pay${taka ? "" : ` in ${v.currency}`}: the whole amount is kept as an advance.`
        }
        loading={loading && "purchases"}
        rows={open.map((p) => {
          const late = Boolean(p.dueDate && v.date && p.dueDate < v.date);
          return {
            ...p,
            href: `/admin/purchases/${p.id}`,
            when: p.dueDate
              ? `${late ? "Was due" : "Pay by"} ${formatDay(p.dueDate)}`
              : `Ordered ${formatDay(p.orderDate)}`,
            late,
            note: p.billNumber ? `bill ${p.billNumber}` : "no bill yet",
          };
        })}
        amount={v.amount}
        money={money}
        empty={
          v.supplier
            ? "It stays with them until you apply it to a purchase or they pay it back."
            : "Nothing to show yet."
        }
        error={errors.allocations}
        onApply={(amounts) =>
          patch({
            purchases: v.purchases.map((p) => ({
              ...p,
              applied: amounts.get(p.id) ?? p.applied,
            })),
          })
        }
      >
        {others && !loading ? (
          <p className="mt-3 text-[13px] text-muted-foreground">
            {others} more to pay in another currency. Record a separate payment
            for {others === 1 ? "it" : "those"}.
          </p>
        ) : null}
      </ApplySection>

      <FormSection title="Notes">
        <AreaField
          {...form.bind("notes")}
          label="Notes (internal)"
          rows={3}
          maxLength={1000}
        />
      </FormSection>
    </RecordForm>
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
