// src/components/admin/delivery-form.tsx
// Delivery challan editor: who it goes to, how, and how many of each order line go out on
// this challan (never more than what's left), with serial numbers per line. For equipment
// going back after repair without a sales order, each line is a repair job. Too little stock
// or a missing serial number is a warning, not a stop.
"use client";

import { startTransition, useActionState, useId, useState } from "react";
import { saveDelivery } from "@/lib/admin/delivery-actions";
import type { DocSaveState } from "@/lib/admin/document-input";
import {
  type DeliveryFormValues,
  type DeliveryLineInput,
  serialList,
} from "@/lib/deliveries/form";
import { stockWarnings } from "@/lib/stock/stock";
import { plural } from "@/lib/todo/todo";
import { cn } from "@/lib/utils";
import { useConfirm } from "./confirm-dialog";
import { Field, useLeaveWarning } from "./content-form-parts";
import { FormLayout, GivenField, useFirstError } from "./form-layout";
import { NameTile } from "./list-line";
import { FormSection } from "./purchase-parts";
import { SerialBox } from "./stock-forms";
import { area, btn, input } from "./styles";

const left = (l: DeliveryLineInput) => Math.max(0, l.ordered - l.delivered);

export function DeliveryForm({
  initial,
  canDispatch = true,
}: {
  initial: DeliveryFormValues;
  /** New and draft challans can be saved and dispatched in one go. */
  canDispatch?: boolean;
}) {
  const uid = useId();
  const id = (n: string) => `${uid}-${n}`;
  const [v, setV] = useState(initial);
  const [dirty, setDirty] = useState(false);
  const [state, action, pending] = useActionState<DocSaveState, FormData>(
    saveDelivery,
    {},
  );
  const errors = state.fieldErrors ?? {};
  const form = useFirstError(state);
  useLeaveWarning(dirty && !pending);
  const [lastState, setLastState] = useState(state);
  if (state !== lastState) {
    setLastState(state);
    if (state.error) setDirty(true);
  }

  const set = <K extends keyof DeliveryFormValues>(
    key: K,
    value: DeliveryFormValues[K],
  ) => {
    setV((prev) => ({ ...prev, [key]: value }));
    setDirty(true);
  };
  const setLine = (lineId: string, patch: Partial<DeliveryLineInput>) =>
    set(
      "lines",
      v.lines.map((l) => (l.lineId === lineId ? { ...l, ...patch } : l)),
    );

  const units = v.lines.reduce((n, l) => n + l.quantity, 0);
  const remaining = v.lines.reduce((n, l) => n + left(l), 0);
  const over = v.lines.find((l) => l.quantity > left(l));
  const short = v.lines.some(
    (l) => l.stock?.counted && l.quantity > l.stock.onHand,
  );
  // Products marked as having serial numbers should carry them; a missing one prints as a
  // blank to fill in
  const noSerials = v.lines.filter(
    (l) => l.stock?.serials && serialList(l.serials).length < l.quantity,
  ).length;

  const [confirm, confirmDialog] = useConfirm();
  const warnings = stockWarnings(v.lines);

  const submit = async (dispatch: boolean) => {
    if (
      dispatch &&
      warnings.length &&
      !(await confirm({
        title: "Dispatch anyway?",
        message: "The goods can still go out, but these don't match the stock:",
        details: warnings,
        tip: "Until they're corrected, they show under “Needs fixing” in Stock.",
        confirmLabel: "Dispatch anyway",
        cancelLabel: "Go back",
      }))
    )
      return;
    const payload = {
      id: v.id,
      orderId: v.orderId,
      date: v.date,
      name: v.name,
      company: v.company,
      phone: v.phone,
      address: v.address,
      method: v.method,
      trackingRef: v.trackingRef,
      notes: v.notes,
      accessories: v.accessories,
      lines: v.lines.map((l) => ({
        lineId: l.lineId,
        quantity: l.quantity,
        inTheBox: l.inTheBox,
        serials: l.serials,
      })),
      dispatch,
    };
    const data = new FormData();
    data.set("payload", JSON.stringify(payload));
    setDirty(false);
    startTransition(() => action(data));
  };

  const sendAll = (all: boolean) =>
    set(
      "lines",
      v.lines.map((l) => ({ ...l, quantity: all ? left(l) : 0 })),
    );

  return (
    <form
      ref={form}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        submit(false);
      }}
    >
      <FormLayout
        label="On this challan"
        figure={plural(units, "unit")}
        note={v.company || v.name}
        rows={[
          v.orderNumber
            ? { label: "Sales order", value: v.orderNumber }
            : { label: "Going back", value: "After repair" },
          { label: "Left to deliver", value: remaining },
          { label: "Going now", value: units },
          {
            label: "Left after this",
            value: Math.max(0, remaining - units),
            strong: true,
          },
        ]}
        extra={
          noSerials || short ? (
            <>
              {noSerials ? (
                <p>
                  {plural(noSerials, "item")} without all serial numbers. The
                  challan prints a blank line to write them in.
                </p>
              ) : null}
              {short ? <p>More is going out than the stock shows.</p> : null}
            </>
          ) : null
        }
        save={
          canDispatch
            ? { label: "Save and dispatch", onClick: () => submit(true) }
            : { label: "Save changes" }
        }
        second={
          canDispatch
            ? { label: v.id ? "Save changes" : "Save as draft" }
            : undefined
        }
        state={state}
        problem={
          over ? `${over.name}: only ${left(over)} left to deliver.` : null
        }
        pending={pending}
        dirty={dirty}
        disabled={!units || Boolean(over)}
      >
        <FormSection
          title="Items going out"
          description={
            v.orderId
              ? "Enter how many go on this challan. The rest can follow on another."
              : "The customer's own equipment. Enter 0 for a piece that stays here for now."
          }
          actions={
            <div className="flex gap-2">
              <button
                type="button"
                disabled={units === remaining && !over}
                onClick={() => sendAll(true)}
                className={btn}
              >
                Everything left
              </button>
              <button
                type="button"
                disabled={!units}
                onClick={() => sendAll(false)}
                className={btn}
              >
                Clear
              </button>
            </div>
          }
        >
          {errors.lines ? (
            <p
              role="alert"
              data-invalid
              className="mb-4 text-sm text-destructive"
            >
              {errors.lines}
            </p>
          ) : null}
          <ul className="-my-5 divide-y divide-border/60">
            {v.lines.map((l) => (
              <DeliveryLine
                key={l.lineId}
                l={l}
                ordered={v.orderId !== null}
                id={id(l.lineId)}
                onChange={(patch) => setLine(l.lineId, patch)}
              />
            ))}
          </ul>
        </FormSection>

        <FormSection title="Challan">
          <div className="grid gap-4 sm:grid-cols-2">
            <GivenField label="Challan number" value={v.number} />
            <Field id={id("date")} label="Challan date" error={errors.date}>
              <input
                id={id("date")}
                type="date"
                value={v.date}
                onChange={(e) => set("date", e.target.value)}
                aria-invalid={Boolean(errors.date)}
                className={input}
              />
            </Field>
            <Field
              id={id("method")}
              label="Delivery method"
              error={errors.method}
            >
              <input
                id={id("method")}
                list={id("methods")}
                value={v.method}
                maxLength={80}
                onChange={(e) => set("method", e.target.value)}
                className={input}
              />
              <datalist id={id("methods")}>
                {v.methods.map((m) => (
                  <option key={m} value={m} />
                ))}
              </datalist>
            </Field>
            <Field
              id={id("trackingRef")}
              label="Consignment or vehicle number"
              error={errors.trackingRef}
              hint="Courier booking number, vehicle or driver."
            >
              <input
                id={id("trackingRef")}
                value={v.trackingRef}
                maxLength={80}
                onChange={(e) => set("trackingRef", e.target.value)}
                className={input}
              />
            </Field>
          </div>
        </FormSection>

        <FormSection title="Deliver to">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Field id={id("company")} label="Company" error={errors.company}>
                <input
                  id={id("company")}
                  value={v.company}
                  maxLength={160}
                  onChange={(e) => set("company", e.target.value)}
                  className={input}
                />
              </Field>
            </div>
            <Field id={id("name")} label="Contact person" error={errors.name}>
              <input
                id={id("name")}
                value={v.name}
                maxLength={120}
                onChange={(e) => set("name", e.target.value)}
                aria-invalid={Boolean(errors.name)}
                className={input}
              />
            </Field>
            <Field id={id("phone")} label="Phone" error={errors.phone}>
              <input
                id={id("phone")}
                type="tel"
                value={v.phone}
                maxLength={30}
                onChange={(e) => set("phone", e.target.value)}
                aria-invalid={Boolean(errors.phone)}
                className={input}
              />
            </Field>
            <div className="sm:col-span-2">
              <Field id={id("address")} label="Address" error={errors.address}>
                <textarea
                  id={id("address")}
                  rows={3}
                  value={v.address}
                  maxLength={600}
                  onChange={(e) => set("address", e.target.value)}
                  aria-invalid={Boolean(errors.address)}
                  className={area}
                />
              </Field>
            </div>
          </div>
        </FormSection>

        <FormSection title="Extra accessories and notes">
          <div className="grid gap-4 md:grid-cols-2">
            <Field
              id={id("accessories")}
              label="Extra accessories"
              error={errors.accessories}
              hint="One per line, e.g. Carrying case × 1. Empty hides the box."
            >
              <textarea
                id={id("accessories")}
                rows={4}
                maxLength={2000}
                value={v.accessories}
                onChange={(e) => set("accessories", e.target.value)}
                className={area}
              />
            </Field>
            <Field
              id={id("notes")}
              label="Notes"
              error={errors.notes}
              hint="Printed on the challan."
            >
              <textarea
                id={id("notes")}
                rows={4}
                maxLength={1000}
                value={v.notes}
                onChange={(e) => set("notes", e.target.value)}
                className={area}
              />
            </Field>
          </div>
        </FormSection>
      </FormLayout>
      {confirmDialog}
    </form>
  );
}

/** One item: how many go now, and for those the serial numbers and extras. */
function DeliveryLine({
  l,
  ordered,
  id,
  onChange,
}: {
  l: DeliveryLineInput;
  /** From a sales order. */
  ordered: boolean;
  id: string;
  onChange: (patch: Partial<DeliveryLineInput>) => void;
}) {
  const max = left(l);
  const done = !max && !l.quantity;
  return (
    <li className="py-5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="flex min-w-0 flex-1 basis-72 items-center gap-3.5">
          <NameTile
            name={l.name}
            className={cn("max-sm:hidden", done && "opacity-50")}
          />
          <div className="min-w-0">
            <p
              className={cn(
                "text-sm font-semibold",
                done && "text-muted-foreground",
              )}
            >
              {l.name}
            </p>
            <p className="text-[13px] text-muted-foreground tabular-nums">
              {[
                l.brand,
                l.model && `Model ${l.model}`,
                l.repairs.length && l.repairs.join(", "),
                ordered && `${l.ordered} ordered`,
                l.delivered && `${l.delivered} sent before`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            {l.unfinished.length ? (
              <p className="text-[13px] font-medium text-amber-700">
                Repair not finished yet: {l.unfinished.join(", ")}
              </p>
            ) : null}
            {l.stock && !done ? (
              <p
                className={cn(
                  "text-[13px]",
                  l.stock.counted && l.quantity > l.stock.onHand
                    ? "font-medium text-amber-700"
                    : "text-muted-foreground",
                )}
              >
                {l.stock.counted
                  ? `${l.stock.onHand} in stock`
                  : "Stock not counted yet"}
              </p>
            ) : null}
          </div>
        </div>
        {done ? (
          <p className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
            All sent
          </p>
        ) : (
          <div className="flex items-center gap-2 text-sm">
            <input
              id={`${id}-qty`}
              aria-label={`Quantity of ${l.name} on this challan`}
              inputMode="numeric"
              autoComplete="off"
              value={l.quantity || ""}
              placeholder="0"
              onChange={(e) => {
                const n = Number.parseInt(
                  e.target.value.replace(/\D/g, ""),
                  10,
                );
                onChange({ quantity: Number.isFinite(n) ? n : 0 });
              }}
              aria-invalid={l.quantity > max}
              className={cn(
                input,
                "w-20 text-right font-semibold tabular-nums",
              )}
            />
            <span className="w-24 text-muted-foreground tabular-nums">
              of {max} {l.unit}
            </span>
          </div>
        )}
      </div>
      {l.quantity > 0 ? (
        <div className="mt-4 grid gap-4 rounded-xl bg-muted/40 p-4 md:grid-cols-2">
          <SerialBox
            id={`${id}-serials`}
            label={
              l.stock?.serials ? "Serial numbers" : "Serial numbers (if any)"
            }
            optional={!l.stock?.serials}
            value={l.serials}
            units={l.quantity}
            pick={l.stock?.serials ? l.stock.units : []}
            hint={
              serialList(l.serials).length
                ? undefined
                : "The challan prints a blank line to write it in."
            }
            onChange={(serials) => onChange({ serials })}
          />
          <label className="block">
            <span className="mb-1 block text-xs font-medium">Includes</span>
            <textarea
              aria-label={`What ${l.name} includes, one per line`}
              rows={Math.min(6, Math.max(3, l.inTheBox.split("\n").length))}
              value={l.inTheBox}
              maxLength={3000}
              placeholder="One per line. Empty hides it."
              onChange={(e) => onChange({ inTheBox: e.target.value })}
              className={cn(area, "text-xs")}
            />
          </label>
        </div>
      ) : null}
    </li>
  );
}
