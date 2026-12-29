// src/components/admin/shared/forms/choice-fields.tsx
// Boxes that several forms ask for in the same words: an amount, the payment mode, the money
// account, the currency beside an amount, and a choice between a few cards.
"use client";

import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { input } from "../styles";
import { AmountInput } from "./amount-input";
import { Field, SelectField } from "./fields";

/** A labelled money box. `beside` puts something at its end, like the currency. */
export function AmountField({
  id,
  label,
  error,
  hint,
  wide,
  beside,
  main,
  className,
  ...box
}: Omit<ComponentProps<typeof AmountInput>, "id"> & {
  id: string;
  label: string;
  error?: string;
  hint?: ReactNode;
  wide?: boolean;
  beside?: ReactNode;
  /** The form's most important figure: larger. */
  main?: boolean;
}) {
  const amount = (
    <AmountInput
      id={id}
      aria-invalid={Boolean(error)}
      {...box}
      className={cn(
        "text-left",
        main && "text-base font-semibold",
        beside && "rounded-r-none",
        className,
      )}
    />
  );
  return (
    <Field {...{ id, label, error, hint, wide }}>
      {beside ? (
        <div className="flex">
          {amount}
          {beside}
        </div>
      ) : (
        amount
      )}
    </Field>
  );
}

/** For an AmountField's `beside`. */
export const CurrencySelect = ({
  value,
  codes,
  onPick,
}: {
  value: string;
  codes: string[];
  onPick: (code: string) => void;
}) => (
  <select
    aria-label="Currency"
    value={value}
    onChange={(e) => onPick(e.target.value)}
    className={cn(input, "w-24 shrink-0 rounded-l-none border-l-0 bg-muted/40")}
  >
    {codes.map((code) => (
      <option key={code} value={code}>
        {code}
      </option>
    ))}
  </select>
);

type SelectProps = Omit<ComponentProps<typeof SelectField>, "children">;

/** How it was paid: the list from Settings. */
export const ModeField = ({
  modes,
  label = "Payment mode",
  ...box
}: Omit<SelectProps, "label"> & { modes: string[]; label?: string }) => (
  <SelectField label={label} {...box}>
    {modes.map((m) => (
      <option key={m} value={m}>
        {m}
      </option>
    ))}
  </SelectField>
);

/** One of our money accounts, or not recorded. */
export const AccountField = ({
  accounts,
  ...box
}: SelectProps & { accounts: { id: string; name: string }[] }) => (
  <SelectField hint="Accounts are managed in Settings." {...box}>
    {accounts.map((a) => (
      <option key={a.id} value={a.id}>
        {a.name}
      </option>
    ))}
    <option value="">Not recorded</option>
  </SelectField>
);

/** A choice between a few cards, each with a line about it. */
export function RadioCards<V extends string | null>({
  name,
  value,
  options,
  onPick,
  className = "sm:grid-cols-2",
}: {
  /** The radio group's name. */
  name: string;
  value: V;
  options: { value: V; label: string; hint: string }[];
  onPick: (value: V) => void;
  className?: string;
}) {
  return (
    <div className={cn("grid gap-2", className)}>
      {options.map((o) => (
        <label
          key={o.label}
          className={cn(
            "flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-sm transition-colors",
            value === o.value
              ? "border-primary/50 bg-primary/[0.04]"
              : "hover:border-foreground/25 hover:bg-muted/40",
          )}
        >
          <input
            type="radio"
            name={name}
            checked={value === o.value}
            onChange={() => onPick(o.value)}
            className="mt-0.5 size-4 shrink-0 accent-primary"
          />
          <span>
            <span className="block font-medium">{o.label}</span>
            <span className="block text-xs text-muted-foreground">
              {o.hint}
            </span>
          </span>
        </label>
      ))}
    </div>
  );
}
