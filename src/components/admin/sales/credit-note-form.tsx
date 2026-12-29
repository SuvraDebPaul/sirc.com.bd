// src/components/admin/sales/credit-note-form.tsx
// A credit note against one invoice (we give the customer credit) or one purchase (the
// supplier gives us credit): which lines, how much, and what happened to the goods.
"use client";

import type { CreditGoods } from "@db/enums";
import { DeleteRecord } from "@/components/admin/shared/delete-record";
import { AmountInput } from "@/components/admin/shared/forms/amount-input";
import {
  AreaField,
  ErrorText,
  GivenField,
  SmallField,
  TextField,
} from "@/components/admin/shared/forms/fields";
import { FormSection } from "@/components/admin/shared/forms/form-section";
import {
  RecordForm,
  useRecordForm,
} from "@/components/admin/shared/forms/record-form";
import { btn, input } from "@/components/admin/shared/styles";
import { SerialBox } from "@/components/admin/stock/stock-forms";
import {
  deleteCreditNote,
  saveCreditNote,
} from "@/lib/admin/sales/credit-note-actions";
import { formatDay } from "@/lib/dates";
import { formatMoney, round2, TAKA } from "@/lib/purchases/money";
import {
  amountFor,
  type CreditLine,
  type CreditSource,
  creditReasons,
  creditTotals,
  freedBy,
} from "@/lib/returns/credit";
import { cn } from "@/lib/utils";

type Row = {
  quantity: number;
  amount: number;
  goods: CreditGoods;
  serials: string;
};

const goodsNames: Record<
  CreditSource["kind"],
  Partial<Record<CreditGoods, string>>
> = {
  CUSTOMER: {
    BACK: "Came back into our stock",
    UNBILLED: "Not delivered, or will be invoiced again",
    NONE: "Nothing came back (price corrected, or kept)",
  },
  SUPPLIER: {
    BACK: "Sent back to them, out of our stock",
    NONE: "Nothing sent back (price corrected)",
  },
};

export function CreditNoteForm({
  source,
  number,
  today,
}: {
  source: CreditSource;
  /** The number it will most likely get. */
  number: string;
  today: string;
}) {
  const customer = source.kind === "CUSTOMER";
  const money = (n: number) => formatMoney(n, source.currency);
  const decimals = source.currency === TAKA && customer ? 0 : 2;
  const open = source.lines.filter((l) => l.unitsLeft > 0 || l.amountLeft > 0);
  const form = useRecordForm(
    () => ({
      date: today,
      reason: "",
      reference: "",
      notes: "",
      extra: 0,
      rows: Object.fromEntries(
        open.map((l): [string, Row] => [
          l.id,
          { quantity: 0, amount: 0, goods: l.goods, serials: "" },
        ]),
      ),
    }),
    saveCreditNote,
  );
  const { id, bind, errors } = form;
  const { rows, extra } = form.v;

  const patch = (l: CreditLine, p: Partial<Row>) =>
    form.patch((prev) => ({
      rows: { ...prev.rows, [l.id]: { ...prev.rows[l.id], ...p } },
    }));
  const setUnits = (l: CreditLine, n: number) =>
    patch(l, {
      quantity: n,
      amount: n ? amountFor(l, n, source.currency) : 0,
      goods: n && !rows[l.id].quantity ? l.goods : rows[l.id].goods,
    });
  const everything = (on: boolean) =>
    form.patch((prev) => ({
      extra: on ? source.extraLeft : 0,
      rows: Object.fromEntries(
        open.map((l) => [
          l.id,
          {
            ...prev.rows[l.id],
            quantity: on ? l.unitsLeft : 0,
            amount: on ? l.amountLeft : 0,
          },
        ]),
      ),
    }));

  const picks = open
    .map((l) => ({ id: l.id, ...rows[l.id] }))
    .filter((r) => r.quantity > 0 || r.amount > 0);
  const t = creditTotals(source, picks, extra);
  const before = round2(
    source.total - source.left.net - source.left.vat - source.left.ait,
  );
  const freed = freedBy({
    total: source.total,
    credited: round2(before + t.total),
    paid: source.paid,
  });
  const due = Math.max(
    0,
    round2(source.total - before - t.total - (source.paid - freed)),
  );
  return (
    <RecordForm
      form={form}
      onSubmit={() => {
        const { rows: _rows, ...rest } = form.v;
        form.submit({
          kind: source.kind,
          sourceId: source.id,
          ...rest,
          lines: picks,
        });
      }}
      label="Total credit"
      figure={money(t.total)}
      note={`${customer ? "To" : "From"} ${source.party.name}`}
      rows={[
        { label: "Before tax", value: money(t.net) },
        t.vat > 0 && {
          label: `VAT ${source.vatPercent}%`,
          value: money(t.vat),
        },
        t.ait > 0 && {
          label: `AIT ${source.aitPercent}%`,
          value: money(t.ait),
        },
        {
          label: `Left to pay on ${source.number}`,
          value: money(due),
          strong: true,
        },
      ]}
      extra={
        <>
          {t.total > 0 && !t.tooMuch && freed > 0 ? (
            <p>
              {money(freed)} already paid becomes{" "}
              {customer
                ? "the customer's advance: use it on another invoice, or refund it."
                : "an advance with them: use it on another purchase, or record their refund."}
            </p>
          ) : null}
          <p>It can&apos;t be changed after saving, so check it first.</p>
        </>
      }
      save={{ label: "Save credit note" }}
      problem={
        t.tooMuch
          ? `Only ${money(source.left.net)} before tax is left to credit.`
          : null
      }
      disabled={t.tooMuch || t.total <= 0}
    >
      <FormSection title="Credit note">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            {...bind("date")}
            label="Date"
            hint={`${source.number} is dated ${formatDay(source.day)}.`}
            type="date"
            min={source.day}
            max={today}
          />
          <GivenField
            label={customer ? "Credit note number" : "Our number for it"}
            value={`${number}, when saved`}
          />
          <div className={cn(customer && "sm:col-span-2")}>
            <TextField
              {...bind("reason")}
              label="Reason"
              hint={
                customer
                  ? "Printed on the credit note. Pick one or write your own."
                  : "Pick one or write your own."
              }
              list={id("reasons")}
              maxLength={120}
            >
              <datalist id={id("reasons")}>
                {creditReasons.map((r) => (
                  <option key={r} value={r} />
                ))}
              </datalist>
            </TextField>
          </div>
          {customer ? null : (
            <TextField
              {...bind("reference")}
              label="Their credit note number"
              hint="From the supplier's paper or email, if there is one."
              maxLength={60}
            />
          )}
        </div>
      </FormSection>

      <FormSection
        title="What's credited"
        description="Enter how many. For a price correction, leave the quantity empty and enter the amount."
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => everything(true)}
              className={btn}
            >
              Everything left
            </button>
            {picks.length || extra ? (
              <button
                type="button"
                onClick={() => everything(false)}
                className={btn}
              >
                Clear
              </button>
            ) : null}
          </div>
        }
      >
        <ul className="-mx-3 -my-2 space-y-1">
          {open.map((l) => {
            const r = rows[l.id];
            const on = r.quantity > 0 || r.amount > 0;
            return (
              <li
                key={l.id}
                className={cn(
                  "rounded-xl px-3 py-3.5 transition-colors",
                  on ? "bg-primary/[0.04]" : "hover:bg-[#f9f7f7]",
                )}
              >
                <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
                  <div className="min-w-0 basis-full sm:flex-1 sm:basis-0">
                    <p className="text-sm font-semibold">{l.name}</p>
                    <p className="mt-0.5 text-[13px] text-muted-foreground tabular-nums">
                      {l.unitsLeft} of {l.quantity} {l.unit ?? ""} and{" "}
                      {money(l.amountLeft)} left to credit
                      {l.delivered !== null
                        ? ` · ${l.delivered} delivered`
                        : ""}
                    </p>
                  </div>
                  <SmallField label="Quantity" className="w-24">
                    <AmountInput
                      decimals={0}
                      max={l.unitsLeft}
                      value={r.quantity}
                      disabled={!l.unitsLeft}
                      onChange={(n) => setUnits(l, n)}
                      className="text-foreground"
                    />
                  </SmallField>
                  <SmallField label="Amount before tax" className="w-36">
                    <AmountInput
                      decimals={decimals}
                      value={r.amount}
                      onChange={(amount) =>
                        patch(l, {
                          amount,
                          ...(r.quantity ? {} : { goods: "NONE" as const }),
                        })
                      }
                      className="text-foreground"
                    />
                  </SmallField>
                </div>
                {on && r.quantity ? (
                  <div className="mt-3 grid gap-4 border-t border-border/60 pt-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor={id(`g-${l.id}`)}
                        className="mb-1 block text-[13px] text-muted-foreground"
                      >
                        What happened to the goods?
                      </label>
                      <select
                        id={id(`g-${l.id}`)}
                        value={r.goods}
                        onChange={(e) =>
                          patch(l, { goods: e.target.value as CreditGoods })
                        }
                        className={input}
                      >
                        {Object.entries(goodsNames[source.kind])
                          .filter(
                            ([g]) => g !== "BACK" || !customer || l.productId,
                          )
                          .map(([g, name]) => (
                            <option key={g} value={g}>
                              {name}
                            </option>
                          ))}
                      </select>
                      {customer && r.goods === "BACK" ? (
                        <p className="mt-1 text-xs text-muted-foreground">
                          Too damaged to sell? Save this, then take{" "}
                          {r.quantity === 1 ? "it" : "them"} out as damaged on
                          the product&apos;s stock page.
                        </p>
                      ) : null}
                    </div>
                    {r.goods === "BACK" && l.serials ? (
                      <SerialBox
                        id={id(`s-${l.id}`)}
                        label={
                          customer
                            ? "Serial numbers that came back"
                            : "Serial numbers sent back"
                        }
                        value={r.serials}
                        onChange={(serials) => patch(l, { serials })}
                        units={r.quantity}
                        pick={l.pick}
                        pickLabel={customer ? "Sent to them" : "In stock"}
                      />
                    ) : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
        {source.extraLeft > 0 ? (
          <div className="mt-4 flex flex-wrap items-start justify-between gap-3 border-t border-border/60 pt-4">
            <div>
              <label htmlFor={id("extra")} className="text-sm font-semibold">
                {customer
                  ? "Delivery and other charges"
                  : "Freight and charges"}
              </label>
              <p className="mt-0.5 text-[13px] text-muted-foreground tabular-nums">
                {money(source.extraLeft)} left to credit
              </p>
              <ErrorText>{errors.extra}</ErrorText>
            </div>
            <AmountInput
              id={id("extra")}
              decimals={decimals}
              value={extra}
              onChange={(n) => form.set("extra", n)}
              aria-invalid={Boolean(errors.extra)}
              className="w-36"
            />
          </div>
        ) : null}
        <ErrorText className="mt-3">{errors.lines}</ErrorText>
      </FormSection>

      <FormSection title="Notes">
        <AreaField
          {...bind("notes")}
          label="Notes (internal)"
          rows={3}
          maxLength={1000}
        />
      </FormSection>
    </RecordForm>
  );
}

export function DeleteCreditNote({
  id,
  number,
  against,
  moved,
}: {
  id: string;
  number: string;
  /** The invoice's or purchase's number. */
  against: string;
  /** Units it put into or took out of stock. */
  moved: number;
}) {
  return (
    <DeleteRecord
      title="Delete credit note"
      onDelete={() => deleteCreditNote(id)}
    >
      Delete credit note <span className="font-semibold">{number}</span>?{" "}
      {against} will be owed in full again, and any money that became an advance
      stays an advance until you apply it.
      {moved
        ? ` The ${moved === 1 ? "unit" : `${moved} units`} it moved in stock won't move back: correct that on the stock page.`
        : ""}{" "}
      This can&apos;t be undone.
    </DeleteRecord>
  );
}
