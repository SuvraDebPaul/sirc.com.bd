// src/components/admin/warranty-tools.tsx
// Buttons for warranty certificates: make them from a challan, void one, delete one (admins).
"use client";

import { Ban, Loader2, ShieldCheck } from "lucide-react";
import { useId, useState, useTransition } from "react";
import {
  deleteWarranty,
  issueWarranties,
  voidWarranty,
} from "@/lib/admin/warranty-actions";
import { formatDay } from "@/lib/quotations/dates";
import { plural } from "@/lib/todo/todo";
import { cn } from "@/lib/utils";
import {
  MAX_PRODUCT_MONTHS,
  type WarrantyLine,
  warrantyEnd,
} from "@/lib/warranty/warranty";
import { useConfirm } from "./confirm-dialog";
import { Field } from "./content-form-parts";
import { Dialog } from "./dialog";
import { DeleteRecord } from "./purchase-parts";
import { btn, input, primary } from "./styles";

const isDay = (d: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d));

export function MakeWarranties(props: {
  deliveryId: string;
  /** Lines with serial numbers that have no certificate yet. */
  lines: WarrantyLine[];
  startDate: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(primary, "shrink-0")}
      >
        <ShieldCheck className="size-4" aria-hidden="true" />
        Make certificates
      </button>
      {open ? <MakeDialog {...props} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function MakeDialog({
  deliveryId,
  lines,
  startDate,
  onClose,
}: Parameters<typeof MakeWarranties>[0] & { onClose: () => void }) {
  const uid = useId();
  const [start, setStart] = useState(startDate);
  const [separate, setSeparate] = useState(false);
  const [rows, setRows] = useState(() =>
    lines.map((l) => ({
      ...l,
      on: l.months > 0,
      text: String(l.months || 12),
    })),
  );
  const [error, setError] = useState<string | null>(null);
  const [pending, run] = useTransition();
  const picked = rows.filter((r) => r.on);
  const count = separate
    ? picked.reduce((n, r) => n + r.serials.length, 0)
    : picked.length;
  const good = (text: string) =>
    /^\d{1,3}$/.test(text) &&
    Number(text) >= 1 &&
    Number(text) <= MAX_PRODUCT_MONTHS;
  const patch = (itemId: string, p: { on?: boolean; text?: string }) =>
    setRows((list) =>
      list.map((r) => (r.itemId === itemId ? { ...r, ...p } : r)),
    );

  return (
    <Dialog
      title="Make warranty certificates"
      description="For the serial numbers on this challan that have none yet."
      onClose={onClose}
      className="w-[min(40rem,calc(100vw-2rem))]"
    >
      <form
        noValidate
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (!isDay(start)) {
            setError("Pick the first day of the warranty.");
            return;
          }
          if (picked.some((r) => !good(r.text))) {
            setError(`Enter between 1 and ${MAX_PRODUCT_MONTHS} months.`);
            return;
          }
          run(async () => {
            const res = await issueWarranties({
              deliveryId,
              startDate: start,
              separate,
              lines: picked.map((r) => ({
                itemId: r.itemId,
                months: Number(r.text),
              })),
            });
            if (res.ok) onClose();
            else setError(res.error ?? "Couldn't make them. Try again.");
          });
        }}
      >
        <div className="max-w-60">
          <Field id={`${uid}-start`} label="Warranty starts on">
            <input
              id={`${uid}-start`}
              type="date"
              value={start}
              onChange={(e) => setStart(e.target.value)}
              className={input}
            />
          </Field>
        </div>
        <ul className="divide-y divide-border/60 rounded-xl border">
          {rows.map((r) => (
            <li
              key={r.itemId}
              className="flex flex-wrap items-start gap-x-4 gap-y-3 p-4"
            >
              <label className="flex min-w-0 flex-1 basis-60 cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={r.on}
                  onChange={(e) => patch(r.itemId, { on: e.target.checked })}
                  className="mt-0.5 size-4 shrink-0 accent-primary"
                />
                <span className="min-w-0 text-sm">
                  <span className="block font-medium">{r.name}</span>
                  <span className="block text-[13px] break-words text-muted-foreground">
                    {r.serials.join(", ")}
                  </span>
                </span>
              </label>
              <div className="w-48 max-sm:pl-7">
                <label
                  htmlFor={`${uid}-${r.itemId}`}
                  className="mb-1 block text-[13px] font-medium"
                >
                  Months
                </label>
                <input
                  id={`${uid}-${r.itemId}`}
                  inputMode="numeric"
                  maxLength={3}
                  value={r.text}
                  disabled={!r.on}
                  aria-invalid={r.on && !good(r.text)}
                  onChange={(e) =>
                    patch(r.itemId, { text: e.target.value.trim() })
                  }
                  className={input}
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  {r.on && good(r.text) && isDay(start)
                    ? `Until ${formatDay(warrantyEnd(start, Number(r.text)))}. `
                    : ""}
                  {r.source}
                </p>
              </div>
            </li>
          ))}
        </ul>
        <label className="flex cursor-pointer items-start gap-3 text-sm">
          <input
            type="checkbox"
            checked={separate}
            onChange={(e) => setSeparate(e.target.checked)}
            className="mt-0.5 size-4 shrink-0 accent-primary"
          />
          <span>
            <span className="block font-medium">
              A separate certificate for every serial number
            </span>
            <span className="block text-[13px] text-muted-foreground">
              Otherwise one per product, with all its serial numbers.
            </span>
          </span>
        </label>
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className={cn(btn, "h-10")}>
            Close
          </button>
          <button
            type="submit"
            disabled={pending || !count}
            className={primary}
          >
            {pending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : null}
            {count ? `Make ${plural(count, "certificate")}` : "Pick a product"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

export function VoidWarranty({ id, number }: { id: string; number: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [confirm, confirmDialog] = useConfirm();
  return (
    <div>
      <button
        type="button"
        disabled={pending}
        onClick={async () => {
          if (
            await confirm({
              title: "Void certificate",
              message: (
                <>
                  Void <span className="font-mono">{number}</span>? It stays on
                  record with its number, but no longer counts. This can't be
                  undone; you can make a new one.
                </>
              ),
              confirmLabel: "Void certificate",
              tone: "danger",
            })
          )
            start(async () => {
              const res = await voidWarranty(id);
              setError(res.error ?? null);
            });
        }}
        className={btn}
      >
        <Ban className="size-4" aria-hidden="true" />
        Void
      </button>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {confirmDialog}
    </div>
  );
}

export const DeleteWarranty = ({
  id,
  number,
}: {
  id: string;
  number: string;
}) => (
  <DeleteRecord title="Delete certificate" onDelete={() => deleteWarranty(id)}>
    Delete <span className="font-mono font-semibold">{number}</span> for good?
    To keep a record instead, void it.
  </DeleteRecord>
);
