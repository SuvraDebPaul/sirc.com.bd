// src/components/admin/sales/delivery-form.tsx
// Delivery challan editor: who it goes to, how, and how many of each order line go out on
// this challan (never more than what's left), with serial numbers per line. For equipment
// going back after repair without a sales order, each line is a repair job. Too little stock
// or a missing serial number is a warning, not a stop.
"use client";

import { useConfirm } from "@/components/admin/shared/confirm-dialog";
import {
  AreaField,
  ErrorText,
  GivenField,
  TextField,
} from "@/components/admin/shared/forms/fields";
import { FormSection } from "@/components/admin/shared/forms/form-section";
import {
  RecordForm,
  useRecordForm,
} from "@/components/admin/shared/forms/record-form";
import { NameTile } from "@/components/admin/shared/lists/list-line";
import { area, btn, input } from "@/components/admin/shared/styles";
import { SerialBox } from "@/components/admin/stock/stock-forms";
import { saveDelivery } from "@/lib/admin/sales/delivery-actions";
import {
  type DeliveryFormValues,
  type DeliveryLineInput,
  serialList,
} from "@/lib/deliveries/form";
import { stockWarnings } from "@/lib/stock/stock";
import { plural } from "@/lib/todo/todo";
import { cn } from "@/lib/utils";

const left = (l: DeliveryLineInput) => Math.max(0, l.ordered - l.delivered);

export function DeliveryForm({
  initial,
  canDispatch = true,
}: {
  initial: DeliveryFormValues;
  /** New and draft challans can be saved and dispatched in one go. */
  canDispatch?: boolean;
}) {
  const form = useRecordForm(initial, saveDelivery);
  const { id, v, set, errors } = form;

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
    form.submit(payload);
  };

  const sendAll = (all: boolean) =>
    set(
      "lines",
      v.lines.map((l) => ({ ...l, quantity: all ? left(l) : 0 })),
    );

  return (
    <RecordForm
      form={form}
      onSubmit={() => submit(false)}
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
      problem={
        over ? `${over.name}: only ${left(over)} left to deliver.` : null
      }
      disabled={!units || Boolean(over)}
      after={confirmDialog}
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
        <ErrorText className="mb-4">{errors.lines}</ErrorText>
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
          <TextField {...form.bind("date")} label="Challan date" type="date" />
          <TextField
            {...form.bind("method")}
            label="Delivery method"
            list={id("methods")}
            maxLength={80}
          >
            <datalist id={id("methods")}>
              {v.methods.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </TextField>
          <TextField
            {...form.bind("trackingRef")}
            label="Consignment or vehicle number"
            hint="Courier booking number, vehicle or driver."
            maxLength={80}
          />
        </div>
      </FormSection>

      <FormSection title="Deliver to">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            {...form.bind("company")}
            label="Company"
            wide
            maxLength={160}
          />
          <TextField
            {...form.bind("name")}
            label="Contact person"
            maxLength={120}
          />
          <TextField
            {...form.bind("phone")}
            label="Phone"
            type="tel"
            maxLength={30}
          />
          <AreaField
            {...form.bind("address")}
            label="Address"
            wide
            rows={3}
            maxLength={600}
          />
        </div>
      </FormSection>

      <FormSection title="Extra accessories and notes">
        <div className="grid gap-4 md:grid-cols-2">
          <AreaField
            {...form.bind("accessories")}
            label="Extra accessories"
            hint="One per line, e.g. Carrying case × 1. Empty hides the box."
            rows={4}
            maxLength={2000}
          />
          <AreaField
            {...form.bind("notes")}
            label="Notes"
            hint="Printed on the challan."
            rows={4}
            maxLength={1000}
          />
        </div>
      </FormSection>
    </RecordForm>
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
