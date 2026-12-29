// src/components/admin/sales/quotation-line.tsx
// One item of a quotation or invoice while it is being written: the product (or any name),
// its picture, quantity and price, and the details that print under it.
"use client";

import { X } from "lucide-react";
import { useState } from "react";
import { BusyIcon } from "@/components/admin/shared/busy-icon";
import { AmountInput } from "@/components/admin/shared/forms/amount-input";
import {
  SmallArea,
  SmallField,
  SmallText,
} from "@/components/admin/shared/forms/fields";
import { area } from "@/components/admin/shared/styles";
import { Thumb } from "@/components/admin/shared/thumb";
import { productForQuote } from "@/lib/admin/sales/quotation-actions";
import { formatPrice } from "@/lib/catalog/format";
import { caps } from "@/lib/catalog/naming";
import { DEFAULT_ORIGIN, missingOrigin } from "@/lib/documents/text";
import {
  emptyLineWith,
  isNewPrice,
  keepsDetails,
  newDetails,
  type QuotationLineInput,
  type QuoteProductHit,
} from "@/lib/quotations/form";
import { plural } from "@/lib/todo/todo";
import { LineAmount, PrintedDetails } from "./document-lines";
import { LineNameInput } from "./line-name-input";

const newKey = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : String(Math.random());

export const blankLine = () => emptyLineWith(newKey());

/** Non-empty lines in a text box. */
const lineCount = (text: string) =>
  text.split(/\r?\n/).filter((l) => l.trim()).length;

/** What a line takes over from the catalogue. */
const fromProduct = (p: QuoteProductHit) => ({
  imageUrl: p.imageUrl,
  highlights: p.highlights,
  inTheBox: p.inTheBox,
  model: p.model,
  brand: p.brand,
  origin: p.origin,
  listPrice: p.price,
  stored: { model: p.model, origin: p.origin },
});

export function QuotationLine({
  line: l,
  index,
  id,
  word,
  units,
  onChange,
}: {
  line: QuotationLineInput;
  index: number;
  /** Ids for this line's boxes. */
  id: (name: string) => string;
  /** "quotation" or "invoice". */
  word: string;
  /** The id of the list of units. */
  units: string;
  onChange: (patch: Partial<QuotationLineInput>) => void;
}) {
  const [refreshing, setRefreshing] = useState(false);
  const [notFilled, setNotFilled] = useState(false);
  /** Puts a catalogue product on the line; quantity, unit, VAT tick and other details stay. */
  const pickProduct = (p: QuoteProductHit) =>
    onChange({
      ...fromProduct(p),
      productId: p.id,
      name: p.name,
      unit: l.unit || "pcs",
      unitPrice: p.price ?? 0,
      keepDetails: undefined,
      keepPrice: undefined,
    });
  /** Fills the product details again (after the product was edited, or on older lines). */
  const refill = async () => {
    if (!l.productId) return;
    setRefreshing(true);
    setNotFilled(false);
    try {
      const p = await productForQuote(l.productId);
      if (p) onChange(fromProduct(p));
    } catch {
      setNotFilled(true);
    } finally {
      setRefreshing(false);
    }
  };
  const toOrigin = () => {
    const el = document.getElementById(id("origin"));
    const box = el?.closest("details");
    if (box) box.open = true;
    el?.focus();
  };

  return (
    <div className="flex gap-4 max-sm:flex-col">
      {l.imageUrl ? (
        <span className="relative shrink-0 self-start">
          <span className="grid size-24 place-items-center overflow-hidden rounded-xl border bg-white">
            <Thumb
              src={l.imageUrl}
              width={192}
              className="size-full object-contain"
            />
          </span>
          <button
            type="button"
            aria-label={`Remove the picture from item ${index + 1}`}
            title={`Leave the picture off the ${word}`}
            onClick={() => onChange({ imageUrl: "" })}
            className="absolute -top-2 -right-2 grid size-6 place-items-center rounded-full border bg-background text-muted-foreground shadow-xs hover:text-destructive"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </span>
      ) : null}
      <div className="grid min-w-0 flex-1 gap-3">
        <LineNameInput
          index={index}
          value={l.name}
          linked={Boolean(l.productId)}
          onText={(name) => onChange({ name })}
          onPick={pickProduct}
        />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-[5rem_5rem_minmax(0,1fr)_minmax(0,1fr)]">
          <SmallField label="Quantity">
            <AmountInput
              decimals={0}
              max={99_999}
              value={l.quantity}
              onChange={(quantity) => onChange({ quantity })}
              className="text-foreground"
            />
          </SmallField>
          <SmallText
            label="Unit"
            value={l.unit}
            maxLength={12}
            list={units}
            placeholder="pcs"
            onText={(unit) => onChange({ unit })}
          />
          <SmallField label="Unit price (৳)">
            <AmountInput
              decimals={0}
              max={100_000_000}
              value={l.unitPrice}
              onChange={(unitPrice) => onChange({ unitPrice })}
              className="text-foreground"
            />
          </SmallField>
          <LineAmount>{formatPrice(l.quantity * l.unitPrice)}</LineAmount>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1 text-[13px] text-muted-foreground">
          <label
            className="inline-flex items-center gap-2"
            title="Untick for items that carry no VAT or AIT"
          >
            <input
              type="checkbox"
              checked={l.taxable}
              onChange={(e) => onChange({ taxable: e.target.checked })}
              className="size-4 accent-primary"
            />
            Counts for VAT and AIT
          </label>
          {l.listPrice === null ? (
            l.productId ? (
              <span>Price on request in the catalogue</span>
            ) : null
          ) : l.unitPrice === l.listPrice ? (
            <span>At the catalogue price</span>
          ) : (
            <button
              type="button"
              onClick={() => onChange({ unitPrice: l.listPrice ?? 0 })}
              className="font-medium text-primary hover:underline"
            >
              Use the catalogue price, {formatPrice(l.listPrice)}
            </button>
          )}
          {isNewPrice(l) ? (
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={l.keepPrice === true}
                onChange={(e) => onChange({ keepPrice: e.target.checked })}
                className="size-4 accent-primary"
              />
              Also show {formatPrice(l.unitPrice)} on the website
            </label>
          ) : null}
        </div>
        <PrintedDetails
          holds={[
            caps(l.brand),
            caps(l.model),
            l.origin,
            l.highlights && plural(lineCount(l.highlights), "highlight"),
            l.inTheBox && `${lineCount(l.inTheBox)} included`,
          ]}
        >
          {l.productId ? (
            <p className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[13px] text-muted-foreground sm:col-span-2">
              From the catalogue. Changes here are for this {word}.
              <button
                type="button"
                disabled={refreshing}
                onClick={refill}
                className="inline-flex items-center gap-1 font-medium text-primary hover:underline disabled:opacity-50"
              >
                <BusyIcon busy={refreshing} className="size-3" />
                Fill again from product
              </button>
              {notFilled ? (
                <span role="alert" className="basis-full text-destructive">
                  The product couldn&apos;t be loaded. Try again.
                </span>
              ) : null}
            </p>
          ) : null}
          <div className="grid gap-3 sm:col-span-2 sm:grid-cols-3">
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
            <SmallText
              id={id("origin")}
              label="Country of origin"
              value={l.origin}
              maxLength={60}
              onText={(origin) => onChange({ origin })}
            />
          </div>
          <SmallArea
            label="Highlights, one per line"
            value={l.highlights}
            maxLength={2000}
            rows={4}
            onText={(highlights) => onChange({ highlights })}
          />
          <SmallArea
            label="Includes, one per line"
            value={l.inTheBox}
            maxLength={1500}
            rows={4}
            onText={(inTheBox) => onChange({ inTheBox })}
          />
        </PrintedDetails>
        {newDetails(l).length ? (
          <label className="flex items-start gap-2 text-[13px]">
            <input
              type="checkbox"
              checked={keepsDetails(l)}
              onChange={(e) => onChange({ keepDetails: e.target.checked })}
              className="mt-0.5 size-4 shrink-0 accent-primary"
            />
            <span>
              Save to the product:{" "}
              {newDetails(l)
                .map(
                  (k) =>
                    `${k === "model" ? "model" : "country of origin"} ${l[k].trim()}${l.stored?.[k] ? ` (now ${l.stored[k]})` : ""}`,
                )
                .join(", ")}
            </span>
          </label>
        ) : null}
        {missingOrigin([l]).length ? (
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-amber-500/30 bg-amber-50 px-3 py-2 text-[13px] text-amber-900">
            <span>
              No country of origin: it will print as {DEFAULT_ORIGIN}{" "}
              (Bangladesh).
            </span>
            <button
              type="button"
              onClick={toOrigin}
              className="font-semibold underline underline-offset-2"
            >
              Enter the country
            </button>
            <button
              type="button"
              onClick={() => onChange({ origin: DEFAULT_ORIGIN })}
              className="font-semibold underline underline-offset-2"
            >
              {DEFAULT_ORIGIN} is correct
            </button>
          </p>
        ) : null}
        <textarea
          aria-label={`Item ${index + 1} other details`}
          value={l.details}
          maxLength={1000}
          rows={Math.min(6, Math.max(1, l.details.split("\n").length))}
          placeholder="Other details (optional), e.g. Problem: Error 9 + Calibration + Training"
          onChange={(e) => onChange({ details: e.target.value })}
          className={area}
        />
      </div>
    </div>
  );
}
