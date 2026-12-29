// src/components/admin/purchases/purchase-form.tsx
// The purchase editor: the supplier, their currency and rate, the lines (from the catalogue,
// typed, or taken from a sales order), charges with live totals, and what the order says about
// delivery. Saves through savePurchase, which recalculates everything on the server.
"use client";

import { useState } from "react";
import {
  DocumentLines,
  LineAmount,
  PrintedDetails,
} from "@/components/admin/sales/document-lines";
import { LineNameInput } from "@/components/admin/sales/line-name-input";
import { LoadingLine } from "@/components/admin/shared/busy-icon";
import { Dialog } from "@/components/admin/shared/dialog";
import { AmountInput } from "@/components/admin/shared/forms/amount-input";
import { AmountField } from "@/components/admin/shared/forms/choice-fields";
import {
  AreaField,
  Field,
  GivenField,
  SelectField,
  SmallArea,
  SmallField,
  SmallText,
  TextField,
} from "@/components/admin/shared/forms/fields";
import { FormSection } from "@/components/admin/shared/forms/form-section";
import {
  RecordForm,
  useRecordForm,
} from "@/components/admin/shared/forms/record-form";
import { SearchPicker } from "@/components/admin/shared/forms/search-picker";
import { SuggestInput } from "@/components/admin/shared/forms/suggest-input";
import { btn } from "@/components/admin/shared/styles";
import {
  lastPriceFor,
  orderLinesToBuy,
  rateFor,
  savePurchase,
  searchOrdersToBuy,
} from "@/lib/admin/purchases/purchase-actions";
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
import { SupplierDialog } from "./supplier-form";
import { SupplierPicker } from "./supplier-picker";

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
          <LoadingLine>Loading the items…</LoadingLine>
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

/** One item of the purchase. */
function PurchaseLine({
  line: l,
  index,
  currency,
  units,
  onPick,
  onChange,
}: {
  line: PurchaseLineInput;
  index: number;
  currency: string;
  /** The id of the list of units. */
  units: string;
  onPick: (p: QuoteProductHit) => void;
  onChange: (change: Partial<PurchaseLineInput>) => void;
}) {
  return (
    <>
      <LineNameInput
        index={index}
        value={l.name}
        linked={Boolean(l.productId)}
        onText={(name) => onChange({ name })}
        onPick={onPick}
      />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-[5rem_5rem_minmax(0,1fr)_minmax(0,1fr)]">
        <SmallField label="Quantity">
          <AmountInput
            decimals={0}
            max={1_000_000}
            value={l.quantity}
            onChange={(quantity) => onChange({ quantity })}
            className="text-foreground"
          />
        </SmallField>
        <SmallText
          label="Unit"
          value={l.unit}
          maxLength={20}
          list={units}
          onText={(unit) => onChange({ unit })}
        />
        <SmallField
          label={`Unit price (${currency === TAKA ? "৳" : currency})`}
        >
          <AmountInput
            value={l.unitPrice}
            onChange={(unitPrice) => onChange({ unitPrice })}
            className="text-foreground"
          />
        </SmallField>
        <LineAmount>
          {formatMoney(round2(l.quantity * l.unitPrice), currency)}
        </LineAmount>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1 text-[13px] text-muted-foreground">
        {l.forDeal ? (
          <span>
            For <span className="font-medium text-foreground">{l.forDeal}</span>
            <button
              type="button"
              aria-label={`Item ${index + 1}: buy for stock instead`}
              onClick={() => onChange({ orderItemId: null, forDeal: null })}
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
      <PrintedDetails
        holds={[caps(l.brand), caps(l.model), l.details && "details"]}
      >
        <SmallText
          label="Brand"
          value={l.brand}
          maxLength={100}
          onText={(brand) => onChange({ brand })}
        />
        <SmallText
          label="Model"
          value={l.model}
          maxLength={100}
          onText={(model) => onChange({ model })}
        />
        <SmallArea
          label="Details, under the item"
          value={l.details}
          maxLength={1000}
          rows={3}
          wide
          placeholder="e.g. accessories, voltage, certificate needed"
          onText={(details) => onChange({ details })}
        />
      </PrintedDetails>
    </>
  );
}

export function PurchaseForm({
  initial,
  signers,
}: {
  initial: PurchaseFormValues;
  signers: QuoteSigner[];
}) {
  const form = useRecordForm(initial, savePurchase);
  const { id, v, patch, errors } = form;

  const [dialog, setDialog] = useState<"supplier" | "order" | null>(null);

  const setLine = (key: string, change: Partial<PurchaseLineInput>) =>
    patch((prev) => ({
      lines: prev.lines.map((l) => (l.key === key ? { ...l, ...change } : l)),
    }));

  const locked = v.amountPaid > 0;
  const taka = v.currency === TAKA;
  const totals = purchaseTotals(v.lines, v);

  /** The rate used last for the currency; stays 0 (and asked for) when there's none. */
  const setCurrency = async (currency: string) => {
    if (currency === v.currency) return;
    patch({ currency, exchangeRate: currency === TAKA ? 1 : 0 });
    if (currency === TAKA) return;
    const rate = await rateFor(currency).catch(() => 0);
    patch((prev) =>
      prev.currency === currency && !prev.exchangeRate
        ? { exchangeRate: rate }
        : {},
    );
  };
  const pickSupplier = (s: SupplierHit) => {
    patch({ supplier: s, attention: s.people[0] ?? "" });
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
    patch((prev) => ({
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

  /** A box that suggests a few texts. */
  const suggest = (
    key: "shipping" | "paymentTerms",
    label: string,
    max: number,
    hint: string,
    ideas: string[],
  ) => (
    <TextField
      {...form.bind(key)}
      label={label}
      hint={hint}
      maxLength={max}
      list={id(`${key}-ideas`)}
    >
      <datalist id={id(`${key}-ideas`)}>
        {ideas.map((i) => (
          <option key={i} value={i} />
        ))}
      </datalist>
    </TextField>
  );
  const money = (n: number) => formatMoney(n, v.currency);
  const filled = v.lines.filter((l) => l.name.trim());
  const unpriced = filled.filter((l) => !l.unitPrice).length;
  const addLine =
    v.lines.length < MAX_PURCHASE_LINES
      ? () => patch({ lines: [...v.lines, blankLine()] })
      : undefined;

  return (
    <RecordForm
      form={form}
      onSubmit={() => {
        const { supplier, lines, number, amountPaid, ...rest } = v;
        form.submit({
          ...rest,
          supplierId: supplier?.id ?? "",
          lines: lines.map(({ key, forDeal, lastBought, ...line }) => line),
        });
      }}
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
            value: formatMoney(Math.round(totals.total * v.exchangeRate), TAKA),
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
      after={
        dialog === "supplier" ? (
          <SupplierDialog
            onSaved={pickSupplier}
            onClose={() => setDialog(null)}
          />
        ) : dialog === "order" ? (
          <FromOrderDialog
            onLines={addFromOrder}
            onClose={() => setDialog(null)}
          />
        ) : null
      }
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
          <SupplierPicker
            picked={
              v.supplier && {
                id: v.supplier.id,
                label: v.supplier.name,
                note: v.supplier.country,
              }
            }
            onPick={pickSupplier}
            locked={locked}
            footer="Not on file? Use New supplier above."
            error={errors.supplierId}
          />
          <Field
            id={id("attention")}
            label="Attention"
            error={errors.attention}
            hint="Who the order is addressed to. Empty hides it."
          >
            <SuggestInput
              id={id("attention")}
              value={v.attention}
              options={v.supplier?.people ?? []}
              invalid={Boolean(errors.attention)}
              listLabel="contacts on file"
              maxLength={120}
              onChange={(attention) => patch({ attention })}
            />
          </Field>
          <TextField
            {...form.bind("reference")}
            label="Supplier's quotation number"
            hint="Printed as “Your Reference”. Empty hides it."
            maxLength={80}
          />
          <SelectField
            id={id("currency")}
            label="Currency"
            error={errors.currency}
            hint="Every price on this purchase is in it."
            value={v.currency}
            disabled={locked}
            onText={setCurrency}
          >
            {currencies.map(([code, name]) => (
              <option key={code} value={code}>
                {code} ({name})
              </option>
            ))}
          </SelectField>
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
          <TextField
            {...form.bind("orderDate")}
            label="Order date"
            type="date"
          />
          <TextField
            {...form.bind("expectedDate")}
            label="Expected by (optional)"
            type="date"
          />
          <GivenField
            label="Order number"
            value={v.number ?? "Given when saved"}
          />
          <div className="sm:col-span-3">
            <SelectField
              id={id("signedBy")}
              label="Signed by"
              hint="Name, designation and signature come from their staff account."
              value={v.signedById ?? ""}
              onText={(text) => patch({ signedById: text || null })}
            >
              {signers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.designation ? `${p.name} (${p.designation})` : p.name}
                </option>
              ))}
              <option value="">Whoever created it</option>
            </SelectField>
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
        <DocumentLines
          lines={v.lines}
          error={errors.lines}
          onLines={(lines) => patch({ lines })}
          onAdd={addLine}
        >
          {(l, i) => (
            <PurchaseLine
              line={l}
              index={i}
              currency={v.currency}
              units={id("units")}
              onPick={(p) => pickProduct(l.key, p)}
              onChange={(change) => setLine(l.key, change)}
            />
          )}
        </DocumentLines>
        <datalist id={id("units")}>
          {units.map((u) => (
            <option key={u} value={u} />
          ))}
        </datalist>
      </FormSection>

      <FormSection
        title="Discount, freight and VAT"
        description="As on their quotation or bill. The totals follow as you type."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <AmountField
            {...form.amount("discount")}
            label={`Discount (${v.currency})`}
            className="text-right"
          />
          <AmountField
            {...form.amount("freight")}
            label={`Freight on their bill (${v.currency})`}
            hint="Freight you pay someone else goes under import costs."
            className="text-right"
          />
          <AmountField
            {...form.amount("vatPercent")}
            label="VAT (%)"
            hint="Counted as part of the cost."
            max={50}
            className="text-right"
          />
          <AmountField
            {...form.amount("adjustment")}
            label={`Adjustment (${v.currency})`}
            hint="Plus or minus, e.g. rounding."
            negative
            max={10_000_000}
            className="text-right"
          />
        </div>
      </FormSection>

      <FormSection
        title="Delivery and terms"
        description="Printed on the purchase order. Empty ones are left out."
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {suggest(
            "shipping",
            "Shipping",
            160,
            "How it should be sent.",
            shippingIdeas,
          )}
          {suggest(
            "paymentTerms",
            "Payment terms",
            300,
            "As agreed with them.",
            paymentIdeas,
          )}
          <AreaField
            {...form.bind("deliverTo")}
            label="Deliver to"
            hint="Empty prints your company name and address."
            wide
            rows={3}
            maxLength={400}
          />
          <AreaField
            {...form.bind("notes")}
            label="Notes for the supplier"
            hint="Printed. For internal notes, use the history on the purchase's page."
            wide
            rows={3}
            maxLength={2000}
          />
        </div>
      </FormSection>
    </RecordForm>
  );
}
