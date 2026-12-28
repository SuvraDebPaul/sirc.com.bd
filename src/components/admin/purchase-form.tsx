// src/components/admin/purchase-form.tsx
// The purchase editor: the supplier, their currency and rate, the lines (from the catalogue,
// typed, or taken from a sales order), charges with live totals, and what the order says about
// delivery. Saves through savePurchase, which recalculates everything on the server.
"use client";

import {
  ArrowDown,
  ArrowUp,
  ChevronRight,
  Loader2,
  Trash2,
  Warehouse,
} from "lucide-react";
import { startTransition, useActionState, useId, useState } from "react";
import type { DocSaveState } from "@/lib/admin/document-input";
import {
  lastPriceFor,
  orderLinesToBuy,
  rateFor,
  savePurchase,
  searchOrdersToBuy,
} from "@/lib/admin/purchase-actions";
import { searchSuppliers } from "@/lib/admin/supplier-actions";
import { caps } from "@/lib/catalog/naming";
import {
  MAX_PURCHASE_LINES,
  type OrderToBuy,
  type PurchaseFormValues,
  type PurchaseLineInput,
  type SupplierHit,
} from "@/lib/purchases/form";
import {
  currencies,
  formatMoney,
  purchaseTotals,
  round2,
  TAKA,
} from "@/lib/purchases/money";
import type { QuoteProductHit, QuoteSigner } from "@/lib/quotations/form";
import { formatPercent } from "@/lib/quotations/totals";
import { plural } from "@/lib/todo/todo";
import { cn } from "@/lib/utils";
import { AttentionInput } from "./contact-fields";
import { Field, useLeaveWarning } from "./content-form-parts";
import { Dialog } from "./dialog";
import { FormLayout, GivenField, useFirstError } from "./form-layout";
import { lineAction } from "./list-line";
import {
  AmountInput,
  FormSection,
  PickedRow,
  SearchPicker,
} from "./purchase-parts";
import { LineNameInput } from "./quotation-form";
import { area, btn, input } from "./styles";
import { SupplierDialog } from "./supplier-form";

const blankLine = (): PurchaseLineInput => ({
  key: crypto.randomUUID(),
  productId: null,
  orderItemId: null,
  forDeal: null,
  name: "",
  model: "",
  brand: "",
  details: "",
  unit: "pcs",
  quantity: 1,
  unitPrice: 0,
  lastBought: null,
});

const units = ["pcs", "set", "nos", "pair", "lot", "unit", "meter", "job"];
const shippingIdeas = ["By air", "By sea", "By courier", "By road", "Pick up"];
const paymentIdeas = [
  "100% advance by T/T",
  "30% advance, balance before shipment",
  "L/C at sight",
  "On delivery",
  "Net 30",
];

/** Picks a sales order and hands back the lines still to be bought for it. */
function FromOrderDialog({
  onLines,
  onClose,
}: {
  onLines: (lines: PurchaseLineInput[]) => string | null;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const pick = async (o: OrderToBuy) => {
    setBusy(true);
    setNote(null);
    try {
      const problem = onLines(await orderLinesToBuy(o.id));
      if (problem) setNote(`${o.label}: ${problem}`);
      else onClose();
    } catch {
      setNote("Couldn't load the order. Please try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Dialog
      title="Add items from a sales order"
      description="Adds what still has to be bought for it. You can change or remove lines afterwards."
      onClose={onClose}
      className="overflow-visible"
    >
      <div className="space-y-3">
        <SearchPicker
          search={searchOrdersToBuy}
          title={(o) => o.label}
          detail={(o) => o.detail}
          onPick={pick}
          placeholder="Sales order, customer, or their PO number"
          recent="Recent sales orders"
        />
        {busy ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            Loading the items…
          </p>
        ) : note ? (
          <p role="alert" className="text-sm text-amber-800">
            {note}
          </p>
        ) : null}
        <div className="flex justify-end border-t pt-4">
          <button type="button" onClick={onClose} className={btn}>
            Close
          </button>
        </div>
      </div>
    </Dialog>
  );
}

export function PurchaseForm({
  initial,
  signers,
}: {
  initial: PurchaseFormValues;
  signers: QuoteSigner[];
}) {
  const uid = useId();
  const id = (n: string) => `${uid}-${n}`;
  const [v, setV] = useState(initial);
  const [dirty, setDirty] = useState(false);
  const [changing, setChanging] = useState(false);
  const [dialog, setDialog] = useState<"supplier" | "order" | null>(null);
  const [state, action, pending] = useActionState<DocSaveState, FormData>(
    savePurchase,
    {},
  );
  const errors = state.fieldErrors ?? {};
  const form = useFirstError(state);
  useLeaveWarning(dirty && !pending);
  // A failed save leaves the changes unsaved
  const [last, setLast] = useState(state);
  if (state !== last) {
    setLast(state);
    if (state.error) setDirty(true);
  }

  const patch = (p: Partial<PurchaseFormValues>) => {
    setV((prev) => ({ ...prev, ...p }));
    setDirty(true);
  };
  const setLine = (key: string, p: Partial<PurchaseLineInput>) =>
    patch({ lines: v.lines.map((l) => (l.key === key ? { ...l, ...p } : l)) });
  const moveLine = (index: number, by: -1 | 1) => {
    const lines = [...v.lines];
    const [line] = lines.splice(index, 1);
    lines.splice(index + by, 0, line);
    patch({ lines });
  };

  const locked = v.amountPaid > 0;
  const taka = v.currency === TAKA;
  const totals = purchaseTotals(v.lines, v);
  const full = v.lines.length >= MAX_PURCHASE_LINES;

  /** The rate used last for the currency; stays 0 (and asked for) when there's none. */
  const setCurrency = async (currency: string) => {
    if (currency === v.currency) return;
    patch({ currency, exchangeRate: currency === TAKA ? 1 : 0 });
    if (currency === TAKA) return;
    const rate = await rateFor(currency).catch(() => 0);
    setV((prev) =>
      prev.currency === currency && !prev.exchangeRate
        ? { ...prev, exchangeRate: rate }
        : prev,
    );
  };
  const pickSupplier = (s: SupplierHit) => {
    patch({ supplier: s, attention: s.people[0] ?? "" });
    setChanging(false);
    setCurrency(s.currency);
  };
  const pickProduct = async (key: string, p: QuoteProductHit) => {
    setLine(key, {
      productId: p.id,
      name: p.name,
      model: p.model,
      brand: p.brand,
      lastBought: null,
    });
    const was = await lastPriceFor(p.id).catch(() => null);
    if (!was) return;
    setV((prev) => ({
      ...prev,
      lines: prev.lines.map((l) =>
        l.key === key && l.productId === p.id
          ? {
              ...l,
              lastBought: was.text,
              // A starting point, only when it's in the same currency
              unitPrice:
                l.unitPrice || (was.currency === prev.currency ? was.price : 0),
            }
          : l,
      ),
    }));
  };
  /** Adds an order's lines; says why when there are none to add. */
  const addFromOrder = (found: PurchaseLineInput[]) => {
    const here = new Set(v.lines.map((l) => l.orderItemId));
    const fresh = found.filter((l) => !here.has(l.orderItemId));
    if (!found.length)
      return "everything on this order is already on a purchase.";
    if (!fresh.length) return "its items are already on this purchase.";
    const kept = v.lines.filter((l) => l.name.trim());
    if (kept.length + fresh.length > MAX_PURCHASE_LINES)
      return `that's more than ${MAX_PURCHASE_LINES} lines.`;
    patch({ lines: [...kept, ...fresh] });
    return null;
  };

  const text = (
    name: "reference" | "shipping" | "paymentTerms",
    label: string,
    max: number,
    hint: string,
    ideas?: string[],
  ) => (
    <Field id={id(name)} label={label} error={errors[name]} hint={hint}>
      <input
        id={id(name)}
        value={v[name]}
        maxLength={max}
        autoComplete="off"
        list={ideas ? id(`${name}-ideas`) : undefined}
        onChange={(e) => patch({ [name]: e.target.value })}
        aria-invalid={Boolean(errors[name])}
        className={input}
      />
      {ideas ? (
        <datalist id={id(`${name}-ideas`)}>
          {ideas.map((i) => (
            <option key={i} value={i} />
          ))}
        </datalist>
      ) : null}
    </Field>
  );
  const money = (n: number) => formatMoney(n, v.currency);
  const filled = v.lines.filter((l) => l.name.trim());
  const unpriced = filled.filter((l) => !l.unitPrice).length;
  const addLine = () => patch({ lines: [...v.lines, blankLine()] });

  return (
    <form
      ref={form}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const { supplier, lines, number, amountPaid, ...rest } = v;
        const data = new FormData();
        data.set(
          "payload",
          JSON.stringify({
            ...rest,
            supplierId: supplier?.id ?? "",
            lines: lines.map(({ key, forDeal, lastBought, ...line }) => line),
          }),
        );
        setDirty(false);
        startTransition(() => action(data));
      }}
    >
      <FormLayout
        label="Purchase total"
        figure={money(totals.total)}
        note={v.supplier ? `From ${v.supplier.name}` : "No supplier picked yet"}
        rows={[
          { label: "Items", value: filled.length },
          { label: "Subtotal", value: money(totals.subtotal) },
          v.discount && { label: "Discount", value: money(-v.discount) },
          v.freight && { label: "Freight", value: money(v.freight) },
          totals.vatAmount && {
            label: `VAT ${formatPercent(v.vatPercent)}%`,
            value: money(totals.vatAmount),
          },
          v.adjustment && { label: "Adjustment", value: money(v.adjustment) },
          { label: "Total", value: money(totals.total), strong: true },
          !taka &&
            v.exchangeRate && {
              label: "About, in taka",
              value: formatMoney(
                Math.round(totals.total * v.exchangeRate),
                TAKA,
              ),
            },
          locked && { label: "Already paid", value: money(v.amountPaid) },
          locked && {
            label: "Left to pay",
            value: money(round2(totals.total - v.amountPaid)),
          },
        ]}
        extra={
          unpriced ? <p>{plural(unpriced, "item")} without a price.</p> : null
        }
        save={{ label: v.id ? "Save changes" : "Save purchase" }}
        state={state}
        pending={pending}
        dirty={dirty}
      >
        {locked ? (
          <p className="rounded-xl border border-amber-500/30 bg-amber-50/70 px-4 py-3 text-sm text-amber-900">
            {formatMoney(v.amountPaid, v.currency)} has been paid on this
            purchase, so the supplier and currency are fixed and the total
            can&apos;t go below that.
          </p>
        ) : null}

        <FormSection
          title="Supplier"
          actions={
            locked ? null : (
              <button
                type="button"
                onClick={() => setDialog("supplier")}
                className={btn}
              >
                New supplier
              </button>
            )
          }
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              {v.supplier && !changing ? (
                <PickedRow
                  icon={Warehouse}
                  href={`/admin/suppliers/${v.supplier.id}`}
                  label={v.supplier.name}
                  note={v.supplier.country ?? undefined}
                  onChange={locked ? undefined : () => setChanging(true)}
                />
              ) : (
                <SearchPicker
                  search={searchSuppliers}
                  title={(s) => s.name}
                  detail={(s) =>
                    [s.country, s.currency, s.people[0]]
                      .filter(Boolean)
                      .join(" · ")
                  }
                  onPick={pickSupplier}
                  placeholder="Select a supplier: name, country, phone or email"
                  recent="Recent suppliers"
                  footer="Not on file? Use New supplier above."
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
              id={id("attention")}
              label="Attention"
              error={errors.attention}
              hint="Who the order is addressed to. Empty hides it."
            >
              <AttentionInput
                id={id("attention")}
                value={v.attention}
                options={v.supplier?.people ?? []}
                invalid={Boolean(errors.attention)}
                onChange={(attention) => patch({ attention })}
              />
            </Field>
            {text(
              "reference",
              "Supplier's quotation number",
              80,
              "Printed as “Your Reference”. Empty hides it.",
            )}
            <Field
              id={id("currency")}
              label="Currency"
              error={errors.currency}
              hint="Every price on this purchase is in it."
            >
              <select
                id={id("currency")}
                value={v.currency}
                disabled={locked}
                onChange={(e) => setCurrency(e.target.value)}
                className={input}
              >
                {currencies.map(([code, name]) => (
                  <option key={code} value={code}>
                    {code} ({name})
                  </option>
                ))}
              </select>
            </Field>
            {taka ? null : (
              <Field
                id={id("rate")}
                label={`Taka for 1 ${v.currency}`}
                error={errors.exchangeRate}
                hint="Used for costs until you record what the bank really charged."
              >
                <AmountInput
                  id={id("rate")}
                  decimals={4}
                  max={100_000}
                  value={v.exchangeRate}
                  onChange={(exchangeRate) => patch({ exchangeRate })}
                  aria-invalid={Boolean(errors.exchangeRate)}
                />
              </Field>
            )}
          </div>
        </FormSection>

        <FormSection title="Order details">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field
              id={id("orderDate")}
              label="Order date"
              error={errors.orderDate}
            >
              <input
                id={id("orderDate")}
                type="date"
                value={v.orderDate}
                onChange={(e) => patch({ orderDate: e.target.value })}
                aria-invalid={Boolean(errors.orderDate)}
                className={input}
              />
            </Field>
            <Field
              id={id("expectedDate")}
              label="Expected by (optional)"
              error={errors.expectedDate}
            >
              <input
                id={id("expectedDate")}
                type="date"
                value={v.expectedDate}
                onChange={(e) => patch({ expectedDate: e.target.value })}
                aria-invalid={Boolean(errors.expectedDate)}
                className={input}
              />
            </Field>
            <GivenField
              label="Order number"
              value={v.number ?? "Given when saved"}
            />
            <div className="sm:col-span-3">
              <Field
                id={id("signedBy")}
                label="Signed by"
                hint="Name, designation and signature come from their staff account."
              >
                <select
                  id={id("signedBy")}
                  value={v.signedById ?? ""}
                  onChange={(e) =>
                    patch({ signedById: e.target.value || null })
                  }
                  className={input}
                >
                  {signers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.designation ? `${p.name} (${p.designation})` : p.name}
                    </option>
                  ))}
                  <option value="">Whoever created it</option>
                </select>
              </Field>
            </div>
          </div>
        </FormSection>

        <FormSection
          title="Items"
          description="Items from a sales order count towards that deal's cost, the rest is stock."
          actions={
            <button
              type="button"
              onClick={() => setDialog("order")}
              className={btn}
            >
              Add from a sales order
            </button>
          }
        >
          <div className="-m-5">
            {errors.lines ? (
              <p
                data-invalid
                role="alert"
                className="border-b border-border/60 px-5 py-3 text-sm text-destructive"
              >
                {errors.lines}
              </p>
            ) : null}
            <ol className="divide-y divide-border/60">
              {v.lines.map((l, i) => (
                <li key={l.key} className="space-y-3 p-5">
                  <div className="flex items-center gap-1">
                    <h3 className="mr-auto font-heading text-sm font-semibold tabular-nums">
                      Item {i + 1}
                    </h3>
                    {v.lines.length > 1 ? (
                      <>
                        <button
                          type="button"
                          aria-label={`Move item ${i + 1} up`}
                          title="Move up"
                          disabled={i === 0}
                          onClick={() => moveLine(i, -1)}
                          className={cn(lineAction, "disabled:opacity-30")}
                        >
                          <ArrowUp className="size-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Move item ${i + 1} down`}
                          title="Move down"
                          disabled={i === v.lines.length - 1}
                          onClick={() => moveLine(i, 1)}
                          className={cn(lineAction, "disabled:opacity-30")}
                        >
                          <ArrowDown className="size-4" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Remove item ${i + 1}`}
                          title="Remove"
                          onClick={() =>
                            patch({
                              lines: v.lines.filter((x) => x.key !== l.key),
                            })
                          }
                          className={cn(
                            lineAction,
                            "-mr-2 hover:bg-destructive/5 hover:text-destructive",
                          )}
                        >
                          <Trash2 className="size-4" aria-hidden="true" />
                        </button>
                      </>
                    ) : null}
                  </div>
                  <LineNameInput
                    index={i}
                    value={l.name}
                    linked={Boolean(l.productId)}
                    onText={(name) => setLine(l.key, { name })}
                    onPick={(p) => pickProduct(l.key, p)}
                  />
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-[5rem_5rem_minmax(0,1fr)_minmax(0,1fr)]">
                    <label
                      htmlFor={id(`qty-${l.key}`)}
                      className="grid gap-1 text-[13px] text-muted-foreground"
                    >
                      Quantity
                      <AmountInput
                        id={id(`qty-${l.key}`)}
                        decimals={0}
                        max={1_000_000}
                        value={l.quantity}
                        onChange={(quantity) => setLine(l.key, { quantity })}
                        className="text-foreground"
                      />
                    </label>
                    <label className="grid gap-1 text-[13px] text-muted-foreground">
                      Unit
                      <input
                        value={l.unit}
                        maxLength={20}
                        list={id("units")}
                        onChange={(e) =>
                          setLine(l.key, { unit: e.target.value })
                        }
                        className={cn(input, "text-foreground")}
                      />
                    </label>
                    <label
                      htmlFor={id(`price-${l.key}`)}
                      className="grid gap-1 text-[13px] text-muted-foreground"
                    >
                      Unit price ({taka ? "৳" : v.currency})
                      <AmountInput
                        id={id(`price-${l.key}`)}
                        value={l.unitPrice}
                        onChange={(unitPrice) => setLine(l.key, { unitPrice })}
                        className="text-foreground"
                      />
                    </label>
                    <div className="grid gap-1 text-right text-[13px] text-muted-foreground">
                      Amount
                      <span className="flex h-10 items-center justify-end text-base font-semibold text-foreground tabular-nums">
                        {money(round2(l.quantity * l.unitPrice))}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1 text-[13px] text-muted-foreground">
                    {l.forDeal ? (
                      <span>
                        For{" "}
                        <span className="font-medium text-foreground">
                          {l.forDeal}
                        </span>
                        <button
                          type="button"
                          aria-label={`Item ${i + 1}: buy for stock instead`}
                          onClick={() =>
                            setLine(l.key, { orderItemId: null, forDeal: null })
                          }
                          className="ml-3 font-medium text-primary hover:underline"
                        >
                          Buy for stock instead
                        </button>
                      </span>
                    ) : (
                      <span>For stock</span>
                    )}
                    {l.lastBought ? <span>{l.lastBought}</span> : null}
                  </div>
                  <details className="group rounded-xl border border-border/60 bg-[#faf8f8] text-sm">
                    <summary className="flex cursor-pointer list-none items-center gap-2 rounded-xl px-3 py-2.5 text-[13px] font-medium outline-none select-none hover:text-primary focus-visible:ring-2 focus-visible:ring-ring/60">
                      <ChevronRight
                        className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-90"
                        aria-hidden="true"
                      />
                      <span className="shrink-0">Printed details</span>
                      <span className="ml-auto truncate font-normal text-muted-foreground">
                        {[caps(l.brand), caps(l.model), l.details && "details"]
                          .filter(Boolean)
                          .join(" · ") || "Nothing yet"}
                      </span>
                    </summary>
                    <div className="grid gap-3 border-t border-border/60 p-3 sm:grid-cols-2">
                      {(
                        [
                          ["brand", "Brand"],
                          ["model", "Model"],
                        ] as const
                      ).map(([key, label]) => (
                        <label
                          key={key}
                          className="grid gap-1 text-[13px] text-muted-foreground"
                        >
                          {label}
                          <input
                            value={l[key]}
                            maxLength={100}
                            onChange={(e) =>
                              setLine(l.key, { [key]: e.target.value })
                            }
                            className={cn(input, "text-foreground")}
                          />
                        </label>
                      ))}
                      <label className="grid gap-1 text-[13px] text-muted-foreground sm:col-span-2">
                        Details, under the item
                        <textarea
                          value={l.details}
                          maxLength={1000}
                          rows={3}
                          placeholder="e.g. accessories, voltage, certificate needed"
                          onChange={(e) =>
                            setLine(l.key, { details: e.target.value })
                          }
                          className={cn(area, "text-foreground")}
                        />
                      </label>
                    </div>
                  </details>
                </li>
              ))}
            </ol>
            <div className="border-t border-border/60 px-5 py-3">
              <button
                type="button"
                disabled={full}
                onClick={addLine}
                className="text-sm font-medium text-primary hover:underline disabled:opacity-50"
              >
                Add another item
              </button>
            </div>
            <datalist id={id("units")}>
              {units.map((u) => (
                <option key={u} value={u} />
              ))}
            </datalist>
          </div>
        </FormSection>

        <FormSection
          title="Discount, freight and VAT"
          description="As on their quotation or bill. The totals follow as you type."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              id={id("discount")}
              label={`Discount (${v.currency})`}
              error={errors.discount}
            >
              <AmountInput
                id={id("discount")}
                value={v.discount}
                onChange={(discount) => patch({ discount })}
                aria-invalid={Boolean(errors.discount)}
              />
            </Field>
            <Field
              id={id("freight")}
              label={`Freight on their bill (${v.currency})`}
              error={errors.freight}
              hint="Freight you pay someone else goes under import costs."
            >
              <AmountInput
                id={id("freight")}
                value={v.freight}
                onChange={(freight) => patch({ freight })}
                aria-invalid={Boolean(errors.freight)}
              />
            </Field>
            <Field
              id={id("vat")}
              label="VAT (%)"
              error={errors.vatPercent}
              hint="Counted as part of the cost."
            >
              <AmountInput
                id={id("vat")}
                max={50}
                value={v.vatPercent}
                onChange={(vatPercent) => patch({ vatPercent })}
                aria-invalid={Boolean(errors.vatPercent)}
              />
            </Field>
            <Field
              id={id("adjustment")}
              label={`Adjustment (${v.currency})`}
              error={errors.adjustment}
              hint="Plus or minus, e.g. rounding."
            >
              <AmountInput
                id={id("adjustment")}
                negative
                max={10_000_000}
                value={v.adjustment}
                onChange={(adjustment) => patch({ adjustment })}
                aria-invalid={Boolean(errors.adjustment)}
              />
            </Field>
          </div>
        </FormSection>

        <FormSection
          title="Delivery and terms"
          description="Printed on the purchase order. Empty ones are left out."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            {text(
              "shipping",
              "Shipping",
              160,
              "How it should be sent.",
              shippingIdeas,
            )}
            {text(
              "paymentTerms",
              "Payment terms",
              300,
              "As agreed with them.",
              paymentIdeas,
            )}
            <div className="sm:col-span-2">
              <Field
                id={id("deliverTo")}
                label="Deliver to"
                error={errors.deliverTo}
                hint="Empty prints your company name and address."
              >
                <textarea
                  id={id("deliverTo")}
                  rows={3}
                  maxLength={400}
                  value={v.deliverTo}
                  onChange={(e) => patch({ deliverTo: e.target.value })}
                  className={area}
                />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field
                id={id("notes")}
                label="Notes for the supplier"
                error={errors.notes}
                hint="Printed. For internal notes, use the history on the purchase's page."
              >
                <textarea
                  id={id("notes")}
                  rows={3}
                  maxLength={2000}
                  value={v.notes}
                  onChange={(e) => patch({ notes: e.target.value })}
                  className={area}
                />
              </Field>
            </div>
          </div>
        </FormSection>
      </FormLayout>

      {dialog === "supplier" ? (
        <SupplierDialog
          onSaved={pickSupplier}
          onClose={() => setDialog(null)}
        />
      ) : dialog === "order" ? (
        <FromOrderDialog
          onLines={addFromOrder}
          onClose={() => setDialog(null)}
        />
      ) : null}
    </form>
  );
}
