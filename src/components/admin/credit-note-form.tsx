// src/components/admin/credit-note-form.tsx
// A credit note against one invoice (we give the customer credit) or one purchase (the
// supplier gives us credit): which lines, how much, and what happened to the goods.
"use client";

import { startTransition, useActionState, useId, useState } from "react";
import {
  deleteCreditNote,
  saveCreditNote,
} from "@/lib/admin/credit-note-actions";
import type { DocSaveState } from "@/lib/admin/document-input";
import { formatMoney, round2, TAKA } from "@/lib/purchases/money";
import { formatDay } from "@/lib/quotations/dates";
import {
  amountFor,
  type CreditLine,
  type CreditSource,
  creditReasons,
  creditTotals,
  freedBy,
} from "@/lib/returns/credit";
import { cn } from "@/lib/utils";
import type { CreditGoods } from "../../../generated/prisma/enums";
import { Field, useLeaveWarning } from "./content-form-parts";
import { FormLayout, GivenField, useFirstError } from "./form-layout";
import { AmountInput, DeleteRecord, FormSection } from "./purchase-parts";
import { SerialBox } from "./stock-forms";
import { area, btn, input } from "./styles";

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
  const uid = useId();
  const id = (n: string) => `${uid}-${n}`;
  const customer = source.kind === "CUSTOMER";
  const money = (n: number) => formatMoney(n, source.currency);
  const decimals = source.currency === TAKA && customer ? 0 : 2;
  const open = source.lines.filter((l) => l.unitsLeft > 0 || l.amountLeft > 0);

  const [date, setDate] = useState(today);
  const [reason, setReason] = useState("");
  const [reference, setReference] = useState("");
  const [notes, setNotes] = useState("");
  const [extra, setExtra] = useState(0);
  const [rows, setRows] = useState<Record<string, Row>>(() =>
    Object.fromEntries(
      open.map((l) => [
        l.id,
        { quantity: 0, amount: 0, goods: l.goods, serials: "" },
      ]),
    ),
  );
  const [dirty, setDirty] = useState(false);
  const [state, action, pending] = useActionState<DocSaveState, FormData>(
    saveCreditNote,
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

  const patch = (l: CreditLine, p: Partial<Row>) => {
    setRows((prev) => ({ ...prev, [l.id]: { ...prev[l.id], ...p } }));
    setDirty(true);
  };
  const setUnits = (l: CreditLine, text: string) => {
    const n = Math.min(
      l.unitsLeft,
      Number.parseInt(text.replace(/\D/g, "") || "0", 10),
    );
    patch(l, {
      quantity: n,
      amount: n ? amountFor(l, n, source.currency) : 0,
      goods: n && !rows[l.id].quantity ? l.goods : rows[l.id].goods,
    });
  };
  const everything = (on: boolean) => {
    setRows((prev) =>
      Object.fromEntries(
        open.map((l) => [
          l.id,
          {
            ...prev[l.id],
            quantity: on ? l.unitsLeft : 0,
            amount: on ? l.amountLeft : 0,
          },
        ]),
      ),
    );
    setExtra(on ? source.extraLeft : 0);
    setDirty(true);
  };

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
    <form
      ref={form}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData();
        data.set(
          "payload",
          JSON.stringify({
            kind: source.kind,
            sourceId: source.id,
            date,
            reason,
            reference,
            notes,
            extra,
            lines: picks,
          }),
        );
        setDirty(false);
        startTransition(() => action(data));
      }}
    >
      <FormLayout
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
        state={state}
        problem={
          t.tooMuch
            ? `Only ${money(source.left.net)} before tax is left to credit.`
            : null
        }
        pending={pending}
        dirty={dirty}
        disabled={t.tooMuch || t.total <= 0}
      >
        <FormSection title="Credit note">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              id={id("date")}
              label="Date"
              error={errors.date}
              hint={`${source.number} is dated ${formatDay(source.day)}.`}
            >
              <input
                id={id("date")}
                type="date"
                value={date}
                min={source.day}
                max={today}
                onChange={(e) => {
                  setDate(e.target.value);
                  setDirty(true);
                }}
                aria-invalid={Boolean(errors.date)}
                className={input}
              />
            </Field>
            <GivenField
              label={customer ? "Credit note number" : "Our number for it"}
              value={`${number}, when saved`}
            />
            <div className={cn(customer && "sm:col-span-2")}>
              <Field
                id={id("reason")}
                label="Reason"
                error={errors.reason}
                hint={
                  customer
                    ? "Printed on the credit note. Pick one or write your own."
                    : "Pick one or write your own."
                }
              >
                <input
                  id={id("reason")}
                  list={id("reasons")}
                  value={reason}
                  maxLength={120}
                  autoComplete="off"
                  onChange={(e) => {
                    setReason(e.target.value);
                    setDirty(true);
                  }}
                  aria-invalid={Boolean(errors.reason)}
                  className={input}
                />
                <datalist id={id("reasons")}>
                  {creditReasons.map((r) => (
                    <option key={r} value={r} />
                  ))}
                </datalist>
              </Field>
            </div>
            {customer ? null : (
              <Field
                id={id("reference")}
                label="Their credit note number"
                error={errors.reference}
                hint="From the supplier's paper or email, if there is one."
              >
                <input
                  id={id("reference")}
                  value={reference}
                  maxLength={60}
                  autoComplete="off"
                  onChange={(e) => {
                    setReference(e.target.value);
                    setDirty(true);
                  }}
                  className={input}
                />
              </Field>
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
                    <div className="w-24">
                      <label
                        htmlFor={id(`q-${l.id}`)}
                        className="mb-1 block text-[13px] text-muted-foreground"
                      >
                        Quantity
                      </label>
                      <input
                        id={id(`q-${l.id}`)}
                        inputMode="numeric"
                        value={r.quantity || ""}
                        placeholder="0"
                        disabled={!l.unitsLeft}
                        onChange={(e) => setUnits(l, e.target.value)}
                        className={cn(input, "text-right tabular-nums")}
                      />
                    </div>
                    <div className="w-36">
                      <label
                        htmlFor={id(`a-${l.id}`)}
                        className="mb-1 block text-[13px] text-muted-foreground"
                      >
                        Amount before tax
                      </label>
                      <AmountInput
                        id={id(`a-${l.id}`)}
                        decimals={decimals}
                        value={r.amount}
                        onChange={(amount) =>
                          patch(l, {
                            amount,
                            ...(r.quantity ? {} : { goods: "NONE" as const }),
                          })
                        }
                      />
                    </div>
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
                {errors.extra ? (
                  <p className="text-sm text-destructive">{errors.extra}</p>
                ) : null}
              </div>
              <AmountInput
                id={id("extra")}
                decimals={decimals}
                value={extra}
                onChange={(n) => {
                  setExtra(n);
                  setDirty(true);
                }}
                aria-invalid={Boolean(errors.extra)}
                className="w-36"
              />
            </div>
          ) : null}
          {errors.lines ? (
            <p
              data-invalid
              role="alert"
              className="mt-3 text-sm text-destructive"
            >
              {errors.lines}
            </p>
          ) : null}
        </FormSection>

        <FormSection title="Notes">
          <Field id={id("notes")} label="Notes (internal)" error={errors.notes}>
            <textarea
              id={id("notes")}
              rows={3}
              maxLength={1000}
              value={notes}
              onChange={(e) => {
                setNotes(e.target.value);
                setDirty(true);
              }}
              className={area}
            />
          </Field>
        </FormSection>
      </FormLayout>
    </form>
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
