// src/components/admin/stock-forms.tsx
// Stock changes (count, return, loss), a product's stock settings, and the serial numbers of
// units on the shelf, on a purchase and on a challan.
"use client";

import { Check, Loader2, PencilLine, ScanLine, Trash2 } from "lucide-react";
import {
  startTransition,
  useActionState,
  useId,
  useState,
  useTransition,
} from "react";
import type { DocSaveState } from "@/lib/admin/document-input";
import {
  deleteSerial,
  renameSerial,
  saveDeliverySerials,
  savePurchaseSerials,
  saveStockChange,
  saveStockSettings,
} from "@/lib/admin/stock-actions";
import { serialList } from "@/lib/deliveries/form";
import { dhakaToday } from "@/lib/quotations/dates";
import { serialKey, serialKeys, stockReasons } from "@/lib/stock/stock";
import { cn } from "@/lib/utils";
import type { StockReason } from "../../../generated/prisma/enums";
import { useConfirm } from "./confirm-dialog";
import { Field } from "./content-form-parts";
import { Dialog } from "./dialog";
import { area, btn, input, primary } from "./styles";

const digits = (text: string) => text.replace(/\D/g, "").slice(0, 9);

function SaveButton({
  pending,
  children,
  disabled,
}: {
  pending: boolean;
  children: React.ReactNode;
  disabled?: boolean;
}) {
  return (
    <button type="submit" disabled={pending || disabled} className={primary}>
      {pending ? (
        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
      ) : (
        <Check className="size-4" aria-hidden="true" />
      )}
      {children}
    </button>
  );
}

function FormMessage({ state }: { state: DocSaveState }) {
  if (state.error)
    return (
      <p role="alert" className="text-sm text-destructive">
        {state.error}
      </p>
    );
  return state.ok ? (
    <output className="block text-sm font-medium text-emerald-700">
      Saved.
    </output>
  ) : null;
}

/** Sends a JSON payload to a form action. */
const send = (action: (data: FormData) => void, payload: unknown) => {
  const data = new FormData();
  data.set("payload", JSON.stringify(payload));
  startTransition(() => action(data));
};

/* ------------------------------------------------------ serial numbers */

/**
 * A box of serial numbers, one per line: type, paste or scan (a barcode scanner presses Enter
 * after each one). `pick` lists units that can be added with a click.
 */
export function SerialBox({
  id,
  label,
  value,
  onChange,
  units,
  pick = [],
  pickLabel = "In stock",
  hint,
  optional = false,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** How many are expected. */
  units: number;
  pick?: string[];
  /** Where the listed serial numbers are now. */
  pickLabel?: string;
  hint?: string;
  /** The product isn't marked as having serial numbers: none is fine. */
  optional?: boolean;
}) {
  const [filter, setFilter] = useState("");
  const keys = serialKeys(value);
  const has = new Set(keys);
  const find = serialKey(filter);
  const free = pick.filter((s) => !has.has(s) && s.includes(find));
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-medium">
        {label}
      </label>
      <textarea
        id={id}
        rows={Math.min(8, Math.max(3, units))}
        value={value}
        maxLength={40_000}
        spellCheck={false}
        placeholder="Type, paste or scan. One per line."
        onChange={(e) => onChange(e.target.value)}
        className={cn(area, "font-mono text-xs")}
      />
      <p
        className={cn(
          "mt-1 text-xs",
          keys.length > units
            ? "text-destructive"
            : keys.length < units && !optional
              ? "text-amber-700"
              : "text-muted-foreground",
        )}
      >
        {keys.length} of {units} entered{hint ? `. ${hint}` : ""}
      </p>
      {pick.length ? (
        <div className="mt-2 rounded-lg border bg-muted/20 p-2">
          <div className="mb-1.5 flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              {pickLabel}: click to add
              {free.length > 24 ? ` (${free.length})` : ""}
            </span>
            {pick.length > 12 ? (
              <input
                type="search"
                aria-label="Find a serial number in stock"
                placeholder="Find…"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.preventDefault();
                }}
                className={cn(input, "h-7 w-32 px-2 text-xs")}
              />
            ) : null}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {free.slice(0, 24).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => onChange([...serialList(value), s].join("\n"))}
                className="rounded-md border bg-background px-2 py-1 font-mono text-xs outline-none hover:border-primary/40 hover:text-primary focus-visible:ring-2 focus-visible:ring-primary/30"
              >
                {s}
              </button>
            ))}
            {free.length ? null : (
              <span className="text-xs text-muted-foreground">
                {filter ? "None match." : "All added."}
              </span>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------- stock changes */

export function StockChangeForm(props: {
  productId: string;
  onHand: number;
  counted: boolean;
  serials: boolean;
  /** Serial numbers on the shelf now. */
  shelf: string[];
  /** Units picked for a challan that hasn't left. */
  picked: number;
  /** Changes whenever this product's stock does. */
  version: string;
}) {
  // A fresh form after each save and whenever the stock changes: the list of units on the
  // shelf must never be an old one, or a count would take the new units out
  const [saves, setSaves] = useState(0);
  return (
    <StockChangeFields
      key={`${saves} ${props.version}`}
      {...props}
      saved={saves > 0}
      onSaved={() => setSaves((n) => n + 1)}
    />
  );
}

function StockChangeFields({
  productId,
  onHand,
  counted,
  serials,
  shelf,
  picked,
  saved,
  onSaved,
}: Parameters<typeof StockChangeForm>[0] & {
  saved: boolean;
  onSaved: () => void;
}) {
  const uid = useId();
  const id = (n: string) => `${uid}-${n}`;
  const [reason, setReason] = useState<StockReason>("COUNT");
  const [units, setUnits] = useState("");
  const [cost, setCost] = useState("");
  const [date, setDate] = useState(dhakaToday());
  const [text, setText] = useState(shelf.join("\n"));
  const [notes, setNotes] = useState("");
  const [state, action, pending] = useActionState<DocSaveState, FormData>(
    async (prev, data) => {
      const res = await saveStockChange(prev, data);
      if (res.ok) onSaved();
      return res;
    },
    {},
  );
  const errors = state.fieldErrors ?? {};
  const count = reason === "COUNT";
  const out = !count && reason !== "RETURN";
  const n = units ? Number(units) : 0;
  const after = count ? n : reason === "RETURN" ? onHand + n : onHand - n;
  // Units on the shelf that a count leaves off its list are taken out of stock
  const typed = new Set(serialKeys(text));
  const dropped = count && serials ? shelf.filter((s) => !typed.has(s)) : [];

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        send(action, {
          productId,
          reason,
          date,
          units: units === "" ? undefined : units,
          unitCost: count && cost ? Number(cost) : null,
          serials: serials ? text : "",
          notes,
        });
      }}
      className="space-y-4"
    >
      <Field id={id("reason")} label="What happened?">
        <select
          id={id("reason")}
          value={reason}
          onChange={(e) => {
            const next = e.target.value as StockReason;
            setReason(next);
            setText(next === "COUNT" ? shelf.join("\n") : "");
          }}
          className={input}
        >
          {stockReasons.map((r) => (
            <option key={r.reason} value={r.reason}>
              {r.label}
            </option>
          ))}
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field
          id={id("units")}
          label={count ? "Units counted" : "How many"}
          error={errors.units}
        >
          <input
            id={id("units")}
            inputMode="numeric"
            autoComplete="off"
            value={units}
            onChange={(e) => setUnits(digits(e.target.value))}
            aria-invalid={Boolean(errors.units)}
            className={cn(input, "tabular-nums")}
          />
        </Field>
        <Field id={id("date")} label="Date" error={errors.date}>
          <input
            id={id("date")}
            type="date"
            max={dhakaToday()}
            value={date}
            onChange={(e) => setDate(e.target.value)}
            aria-invalid={Boolean(errors.date)}
            className={input}
          />
        </Field>
      </div>
      {count && n > onHand ? (
        <Field
          id={id("cost")}
          label="Cost of one unit in taka (optional)"
          error={errors.unitCost}
          hint={`For the ${(n - onHand).toLocaleString("en-US")} added, so stock value and deal profit are right.`}
        >
          <input
            id={id("cost")}
            inputMode="numeric"
            autoComplete="off"
            value={cost}
            onChange={(e) => setCost(digits(e.target.value))}
            className={cn(input, "tabular-nums")}
          />
        </Field>
      ) : null}
      {serials && (n > 0 || dropped.length) ? (
        <SerialBox
          id={id("serials")}
          label={count ? "Serial numbers on the shelf" : "Serial numbers"}
          value={text}
          onChange={setText}
          units={count ? Math.max(0, n - picked) : n}
          pick={out ? shelf : []}
        />
      ) : null}
      {count && picked ? (
        <p className="text-xs text-muted-foreground">
          {picked} {picked === 1 ? "is" : "are"} picked for a challan that
          hasn&apos;t left: include {picked === 1 ? "it" : "them"} in the count,
          not in the list.
        </p>
      ) : null}
      {dropped.length ? (
        <p className="rounded-lg border border-amber-500/30 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          Not on your list, so taken out of stock:{" "}
          <span className="font-mono">
            {dropped.slice(0, 6).join(", ")}
            {dropped.length > 6 ? ` and ${dropped.length - 6} more` : ""}
          </span>
        </p>
      ) : null}
      <Field id={id("notes")} label="Note (optional)" error={errors.notes}>
        <input
          id={id("notes")}
          value={notes}
          maxLength={500}
          onChange={(e) => setNotes(e.target.value)}
          className={input}
        />
      </Field>
      {units !== "" ? (
        <p className="rounded-lg bg-[#f7f5f5] px-3 py-2.5 text-sm text-muted-foreground">
          Stock goes from{" "}
          <span className="font-semibold text-foreground tabular-nums">
            {counted ? onHand : "not counted"}
          </span>{" "}
          to{" "}
          <span
            className={cn(
              "font-semibold tabular-nums",
              after < 0 ? "text-destructive" : "text-foreground",
            )}
          >
            {after}
          </span>
          .
        </p>
      ) : null}
      <FormMessage state={saved && !state.error ? { ok: true } : state} />
      <SaveButton pending={pending} disabled={units === ""}>
        Save
      </SaveButton>
    </form>
  );
}

/* ------------------------------------------------------------ settings */

export function StockSettings({
  productId,
  serials,
  reorderLevel,
}: {
  productId: string;
  serials: boolean;
  reorderLevel: number | null;
}) {
  const uid = useId();
  const [follow, setFollow] = useState(serials);
  const [level, setLevel] = useState(reorderLevel?.toString() ?? "");
  const [state, setState] = useState<DocSaveState>({});
  const [pending, start] = useTransition();
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        start(async () =>
          setState(
            await saveStockSettings({
              productId,
              serials: follow,
              reorderLevel: level === "" ? null : Number(level),
            }),
          ),
        );
      }}
      className="space-y-4"
    >
      <label className="flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          checked={follow}
          onChange={(e) => {
            setFollow(e.target.checked);
            setState({});
          }}
          className="mt-0.5 size-4 accent-primary"
        />
        <span>
          <span className="font-medium">Has serial numbers</span>
          <span className="block text-[13px] text-muted-foreground">
            Ask for them when goods arrive and leave, and follow each unit.
          </span>
        </span>
      </label>
      <Field
        id={`${uid}-level`}
        label="Warn me at"
        hint="When this many or fewer are free to sell. Empty: no warning."
      >
        <input
          id={`${uid}-level`}
          inputMode="numeric"
          autoComplete="off"
          value={level}
          onChange={(e) => {
            setLevel(digits(e.target.value));
            setState({});
          }}
          className={cn(input, "tabular-nums")}
        />
      </Field>
      <FormMessage state={state} />
      <button type="submit" disabled={pending} className={btn}>
        {pending ? (
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        ) : null}
        Save settings
      </button>
    </form>
  );
}

/* ----------------------------------------------------- one serial number */

export function SerialTools({
  id,
  serial,
  canDelete,
}: {
  id: string;
  serial: string;
  canDelete: boolean;
}) {
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(serial);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [confirm, confirmDialog] = useConfirm();
  const run = (fn: () => Promise<{ error?: string }>) =>
    start(async () => {
      const res = await fn();
      setError(res.error ?? null);
      if (!res.error) setOpen(false);
    });
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setValue(serial);
          setError(null);
          setOpen(true);
        }}
        aria-label={`Correct serial number ${serial}`}
        title="Correct"
        className="grid size-8 place-items-center rounded-lg text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60"
      >
        <PencilLine className="size-4" aria-hidden="true" />
      </button>
      {open ? (
        <Dialog
          title="Correct a serial number"
          description="For typing mistakes. The stock quantity doesn't change."
          onClose={() => setOpen(false)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              run(() => renameSerial(id, value));
            }}
            className="space-y-4"
          >
            <Field id={`${uid}-serial`} label="Serial number">
              <input
                id={`${uid}-serial`}
                value={value}
                maxLength={80}
                autoComplete="off"
                onChange={(e) => setValue(e.target.value)}
                className={cn(input, "font-mono")}
              />
            </Field>
            {error ? (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            ) : null}
            <div className="flex flex-wrap justify-end gap-3 border-t pt-4">
              {canDelete ? (
                <button
                  type="button"
                  disabled={pending}
                  onClick={async () => {
                    if (
                      await confirm({
                        title: "Delete serial number",
                        message: (
                          <>
                            Delete <span className="font-mono">{serial}</span>{" "}
                            from the stock records? The quantity stays the same.
                          </>
                        ),
                        irreversible: true,
                        confirmLabel: "Delete",
                        tone: "danger",
                      })
                    )
                      run(() => deleteSerial(id));
                  }}
                  className={cn(btn, "mr-auto text-destructive")}
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                  Delete
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className={btn}
              >
                Cancel
              </button>
              <SaveButton pending={pending}>Save</SaveButton>
            </div>
          </form>
        </Dialog>
      ) : null}
      {confirmDialog}
    </>
  );
}

/* --------------------------------------------------------- on a purchase */

export type PurchaseSerialRow = {
  productId: string;
  name: string;
  quantity: number;
  followed: boolean;
  here: string[];
  gone: string[];
};

export function PurchaseSerialsForm({
  purchaseId,
  rows,
}: {
  purchaseId: string;
  rows: PurchaseSerialRow[];
}) {
  const uid = useId();
  const [text, setText] = useState(() =>
    Object.fromEntries(rows.map((r) => [r.productId, r.here.join("\n")])),
  );
  /** Products turned on here, followed from this save on. */
  const [started, setStarted] = useState<string[]>([]);
  const [state, action, pending] = useActionState<DocSaveState, FormData>(
    savePurchaseSerials,
    {},
  );
  const open = rows.filter((r) => r.followed || started.includes(r.productId));
  const rest = rows.filter((r) => !open.includes(r));
  const over = open.some(
    (r) => serialKeys(text[r.productId]).length > r.quantity - r.gone.length,
  );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        send(action, {
          purchaseId,
          products: open.map((r) => ({
            productId: r.productId,
            serials: text[r.productId],
          })),
        });
      }}
      className="space-y-5"
    >
      {open.map((r) => (
        <div key={r.productId}>
          <p className="mb-2 text-sm font-medium">{r.name}</p>
          <SerialBox
            id={`${uid}-${r.productId}`}
            label="Serial numbers received"
            value={text[r.productId]}
            units={r.quantity - r.gone.length}
            onChange={(value) =>
              setText((t) => ({ ...t, [r.productId]: value }))
            }
          />
          {r.gone.length ? (
            <p className="mt-1 text-xs text-muted-foreground">
              Already sent or taken out:{" "}
              <span className="font-mono">{r.gone.join(", ")}</span>
            </p>
          ) : null}
        </div>
      ))}
      {rest.length ? (
        <div className={cn(open.length && "border-t pt-4")}>
          <p className="mb-2 text-xs text-muted-foreground">
            Items without serial numbers. Turn it on for instruments that have
            them; the product keeps the setting.
          </p>
          <ul className="space-y-2">
            {rest.map((r) => (
              <li
                key={r.productId}
                className="flex items-center justify-between gap-3 text-sm"
              >
                <span className="min-w-0 truncate">
                  {r.quantity} × {r.name}
                </span>
                <button
                  type="button"
                  onClick={() => setStarted((s) => [...s, r.productId])}
                  className={cn(btn, "h-8 shrink-0 text-xs")}
                >
                  <ScanLine className="size-3.5" aria-hidden="true" />
                  Add serial numbers
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      <FormMessage state={state} />
      {open.length ? (
        <SaveButton pending={pending} disabled={over}>
          Save serial numbers
        </SaveButton>
      ) : null}
    </form>
  );
}

/* ---------------------------------------------------------- on a challan */

export type ChallanSerialRow = {
  id: string;
  name: string;
  quantity: number;
  serials: string;
  /** Serial numbers in stock to pick from. */
  pick: string[];
};

/** Fills in serial numbers after the goods have left (the challan itself can't be edited). */
export function ChallanSerialsForm({
  deliveryId,
  rows,
}: {
  deliveryId: string;
  rows: ChallanSerialRow[];
}) {
  const uid = useId();
  const [text, setText] = useState(() =>
    Object.fromEntries(rows.map((r) => [r.id, r.serials])),
  );
  const [state, action, pending] = useActionState<DocSaveState, FormData>(
    saveDeliverySerials,
    {},
  );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        send(action, {
          deliveryId,
          items: rows.map((r) => ({ id: r.id, serials: text[r.id] })),
        });
      }}
      className="space-y-5"
    >
      {rows.map((r) => (
        <div key={r.id}>
          <p className="mb-2 text-sm font-medium">{r.name}</p>
          <SerialBox
            id={`${uid}-${r.id}`}
            label="Serial numbers sent"
            value={text[r.id]}
            units={r.quantity}
            pick={r.pick}
            onChange={(value) => setText((t) => ({ ...t, [r.id]: value }))}
          />
        </div>
      ))}
      <FormMessage state={state} />
      <SaveButton
        pending={pending}
        disabled={rows.some((r) => serialKeys(text[r.id]).length > r.quantity)}
      >
        Save serial numbers
      </SaveButton>
    </form>
  );
}
