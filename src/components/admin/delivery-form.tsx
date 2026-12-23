// src/components/admin/delivery-form.tsx
// Delivery challan editor: who it goes to, how, and how many of each order line go out on
// this challan (never more than what's left), with serial numbers per line. Too little stock
// or a missing serial number is a warning, not a stop.
"use client";

import { Check, Loader2, PackageCheck, Truck, X } from "lucide-react";
import { startTransition, useActionState, useId, useState } from "react";
import { saveDelivery } from "@/lib/admin/delivery-actions";
import type { DocSaveState } from "@/lib/admin/document-input";
import {
  type DeliveryFormValues,
  type DeliveryLineInput,
  serialList,
} from "@/lib/deliveries/form";
import { stockWarnings } from "@/lib/stock/stock";
import { cn } from "@/lib/utils";
import { useConfirm } from "./confirm-dialog";
import { Field, useLeaveWarning } from "./content-form-parts";
import { SerialBox } from "./stock-forms";
import { area, btn, card, cardHeader, input, primary } from "./styles";

function Section({
  title,
  description,
  children,
  bodyClassName,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  bodyClassName?: string;
}) {
  return (
    <section className={cn(card, "overflow-hidden")}>
      <div className={cn(cardHeader, "rounded-t-2xl")}>
        <div>
          <h2 className="font-heading text-base font-semibold">{title}</h2>
          {description ? (
            <p className="text-sm text-muted-foreground">{description}</p>
          ) : null}
        </div>
      </div>
      <div className={cn("p-5 sm:p-6", bodyClassName)}>{children}</div>
    </section>
  );
}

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
  const setLine = (orderItemId: string, patch: Partial<DeliveryLineInput>) =>
    set(
      "lines",
      v.lines.map((l) =>
        l.orderItemId === orderItemId ? { ...l, ...patch } : l,
      ),
    );

  const units = v.lines.reduce((n, l) => n + l.quantity, 0);
  const remaining = v.lines.reduce((n, l) => n + left(l), 0);
  const over = v.lines.find((l) => l.quantity > left(l));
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
        orderItemId: l.orderItemId,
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

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        submit(false);
      }}
      className="space-y-6"
    >
      <Section title="Challan">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field id={id("number")} label="Challan#">
            <input
              id={id("number")}
              value={v.number}
              readOnly
              className={cn(input, "bg-muted/40 font-mono")}
            />
          </Field>
          <Field id={id("order")} label="Sales order#">
            <input
              id={id("order")}
              value={v.orderNumber}
              readOnly
              className={cn(input, "bg-muted/40 font-mono")}
            />
          </Field>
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
          <div className="sm:col-span-2">
            <Field
              id={id("trackingRef")}
              label="Consignment / vehicle number"
              error={errors.trackingRef}
              hint="Courier booking number, vehicle registration, driver's name…"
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
        </div>
      </Section>

      <Section title="Deliver to">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id={id("company")} label="Company" error={errors.company}>
            <input
              id={id("company")}
              value={v.company}
              maxLength={160}
              onChange={(e) => set("company", e.target.value)}
              className={input}
            />
          </Field>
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
                rows={2}
                value={v.address}
                maxLength={600}
                onChange={(e) => set("address", e.target.value)}
                aria-invalid={Boolean(errors.address)}
                className={area}
              />
            </Field>
          </div>
        </div>
      </Section>

      <Section
        title="Items going out"
        description={`${remaining} unit${remaining === 1 ? "" : "s"} left to deliver on ${v.orderNumber}. Enter how many go on this challan; the rest can follow on another.`}
        bodyClassName="p-0 sm:p-0"
      >
        <div className="flex flex-wrap gap-2 border-b px-5 py-3">
          <button
            type="button"
            onClick={() =>
              set(
                "lines",
                v.lines.map((l) => ({ ...l, quantity: left(l) })),
              )
            }
            className={cn(btn, "h-8 text-xs")}
          >
            <PackageCheck className="size-3.5" aria-hidden="true" />
            Everything left
          </button>
          <button
            type="button"
            onClick={() =>
              set(
                "lines",
                v.lines.map((l) => ({ ...l, quantity: 0 })),
              )
            }
            className={cn(btn, "h-8 text-xs")}
          >
            <X className="size-3.5" aria-hidden="true" />
            Clear
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[40rem] text-sm">
            <thead className="border-b bg-muted/40 text-left text-xs tracking-wide text-muted-foreground uppercase">
              <tr>
                <th scope="col" className="px-5 py-2.5 font-medium">
                  Item
                </th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">
                  Ordered
                </th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">
                  Sent before
                </th>
                <th scope="col" className="px-3 py-2.5 text-right font-medium">
                  Left
                </th>
                <th scope="col" className="px-5 py-2.5 text-right font-medium">
                  On this challan
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {v.lines.map((l) => {
                const max = left(l);
                const serials = serialList(l.serials);
                return (
                  <tr
                    key={l.orderItemId}
                    className={cn(
                      !max && !l.quantity && "text-muted-foreground",
                    )}
                  >
                    <td className="px-5 py-3 align-top">
                      <span className="block font-medium">{l.name}</span>
                      {l.brand || l.model ? (
                        <span className="block text-xs text-muted-foreground">
                          {[l.brand, l.model && `Model ${l.model}`]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      ) : null}
                      {l.stock ? (
                        <span
                          className={cn(
                            "block text-xs",
                            l.stock.counted && l.quantity > l.stock.onHand
                              ? "font-medium text-amber-700"
                              : "text-muted-foreground",
                          )}
                        >
                          {l.stock.counted
                            ? `${l.stock.onHand} in stock`
                            : "Stock not counted yet"}
                        </span>
                      ) : null}
                      {l.quantity > 0 ? (
                        <div className="mt-2 grid gap-3 sm:grid-cols-2">
                          <SerialBox
                            id={id(`serials-${l.orderItemId}`)}
                            label={
                              l.stock?.serials
                                ? "Serial numbers"
                                : "Serial numbers (if any)"
                            }
                            optional={!l.stock?.serials}
                            value={l.serials}
                            units={l.quantity}
                            pick={l.stock?.serials ? l.stock.units : []}
                            hint={
                              serials.length
                                ? undefined
                                : "The challan prints a blank line to write it in."
                            }
                            onChange={(value) =>
                              setLine(l.orderItemId, { serials: value })
                            }
                          />
                          <label className="block">
                            <span className="mb-1 block text-xs font-medium">
                              Includes
                            </span>
                            <textarea
                              aria-label={`What ${l.name} includes, one per line`}
                              rows={Math.min(
                                6,
                                Math.max(3, l.inTheBox.split("\n").length),
                              )}
                              value={l.inTheBox}
                              maxLength={3000}
                              placeholder="One per line. Empty hides it."
                              onChange={(e) =>
                                setLine(l.orderItemId, {
                                  inTheBox: e.target.value,
                                })
                              }
                              className={cn(area, "text-xs")}
                            />
                          </label>
                        </div>
                      ) : null}
                    </td>
                    <td className="px-3 py-3 text-right align-top tabular-nums">
                      {l.ordered}
                    </td>
                    <td className="px-3 py-3 text-right align-top tabular-nums">
                      {l.delivered || "—"}
                    </td>
                    <td className="px-3 py-3 text-right align-top font-medium tabular-nums">
                      {max}
                    </td>
                    <td className="px-5 py-3 text-right align-top">
                      <span className="inline-flex items-center gap-1.5">
                        <input
                          aria-label={`Quantity of ${l.name} on this challan`}
                          inputMode="numeric"
                          value={l.quantity || ""}
                          placeholder="0"
                          disabled={!max && !l.quantity}
                          onChange={(e) => {
                            const n = Number.parseInt(
                              e.target.value.replace(/\D/g, ""),
                              10,
                            );
                            setLine(l.orderItemId, {
                              quantity: Number.isFinite(n) ? n : 0,
                            });
                          }}
                          className={cn(
                            input,
                            "h-9 w-20 text-right tabular-nums",
                            l.quantity > max &&
                              "border-destructive text-destructive",
                          )}
                        />
                        <span className="w-8 text-left text-xs text-muted-foreground">
                          {l.unit}
                        </span>
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {errors.lines || over ? (
          <p
            role="alert"
            className="border-t px-5 py-3 text-sm text-destructive"
          >
            {errors.lines ??
              `${over?.name}: only ${over ? left(over) : 0} left to deliver.`}
          </p>
        ) : null}
      </Section>

      <Section
        title="Extra Accessories"
        description="Only if you're supplying extra accessories. Leave it empty and the box isn't printed."
      >
        <Field
          id={id("accessories")}
          label="Accessories supplied"
          error={errors.accessories}
          hint="One per line, e.g. Carrying case × 1."
        >
          <textarea
            id={id("accessories")}
            rows={3}
            maxLength={2000}
            value={v.accessories}
            onChange={(e) => set("accessories", e.target.value)}
            className={area}
          />
        </Field>
      </Section>

      <Section title="Notes">
        <Field
          id={id("notes")}
          label="Notes (printed on the challan)"
          error={errors.notes}
        >
          <textarea
            id={id("notes")}
            rows={3}
            maxLength={1000}
            value={v.notes}
            onChange={(e) => set("notes", e.target.value)}
            className={area}
          />
        </Field>
      </Section>

      <div className="sticky bottom-4 z-20">
        <div
          className={cn(
            "flex flex-wrap items-center gap-3 rounded-2xl border bg-background/95 px-4 py-3 shadow-lg backdrop-blur sm:px-5",
            dirty && "border-amber-500/40",
          )}
        >
          <div className="mr-auto min-w-0 text-sm">
            {state.error && !pending ? (
              <p role="alert" className="text-destructive">
                {state.error}
              </p>
            ) : (
              <p className="text-muted-foreground">
                <span className="font-semibold text-foreground tabular-nums">
                  {units} unit{units === 1 ? "" : "s"}
                </span>{" "}
                on this challan
                {dirty ? " · unsaved changes" : ""}
                {noSerials ? (
                  <span className="block text-amber-700">
                    {noSerials} item{noSerials === 1 ? " is" : "s are"} missing
                    serial numbers
                  </span>
                ) : null}
                {v.lines.some(
                  (l) => l.stock?.counted && l.quantity > l.stock.onHand,
                ) ? (
                  <span className="block text-amber-700">
                    More going out than stock shows
                  </span>
                ) : null}
              </p>
            )}
          </div>
          <button
            type="submit"
            disabled={pending || !units || Boolean(over)}
            className={btn}
          >
            {pending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <Check className="size-4" aria-hidden="true" />
            )}
            {v.id ? "Save changes" : "Save as draft"}
          </button>
          {canDispatch ? (
            <button
              type="button"
              disabled={pending || !units || Boolean(over)}
              onClick={() => submit(true)}
              className={primary}
            >
              <Truck className="size-4" aria-hidden="true" />
              Save and dispatch
            </button>
          ) : null}
        </div>
      </div>
      {confirmDialog}
    </form>
  );
}
