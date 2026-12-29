// src/components/admin/settings/parts/part.tsx
// What the parts of the settings page share: their props, a titled box and a list to type.
"use client";

import type { ReactNode } from "react";
import { AreaField, Field } from "@/components/admin/shared/forms/fields";
import { input } from "@/components/admin/shared/styles";
import type { SettingsValues } from "@/lib/admin/settings/settings";
import { cn } from "@/lib/utils";

export type PartProps = {
  values: SettingsValues;
  /** What's wrong with a field, by its name. */
  errors: Record<string, string>;
  /** Changes with every save, to start again from the saved values. */
  saved: string;
  /** For the fields that don't report changes to the form themselves. */
  onChange: () => void;
};

export const two = "grid gap-4 sm:grid-cols-2";

export const three = "grid gap-4 sm:grid-cols-3";

/** One box. `unit` is written inside its left edge. */
export function Box({
  name,
  label,
  value,
  errors,
  hint,
  unit,
  className,
  ...rest
}: {
  name: string;
  label: string;
  value: string;
  errors: Record<string, string>;
  hint?: ReactNode;
  unit?: string;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <Field id={`s-${name}`} label={label} error={errors[name]} hint={hint}>
      <span className="relative block">
        {unit ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 grid w-9 place-items-center text-sm text-muted-foreground"
          >
            {unit}
          </span>
        ) : null}
        <input
          id={`s-${name}`}
          name={name}
          defaultValue={value}
          autoComplete="off"
          aria-invalid={Boolean(errors[name])}
          className={cn(input, unit && "pl-9 tabular-nums", className)}
          {...rest}
        />
      </span>
    </Field>
  );
}

/** Several lines of text. */
export function Lines({
  name,
  label,
  value,
  errors,
  hint,
  rows = 3,
  max,
  placeholder,
}: {
  name: string;
  label: string;
  value: string;
  errors: Record<string, string>;
  hint?: ReactNode;
  rows?: number;
  max?: number;
  placeholder?: string;
}) {
  return (
    <AreaField
      id={`s-${name}`}
      label={label}
      error={errors[name]}
      hint={hint}
      name={name}
      rows={rows}
      maxLength={max}
      defaultValue={value}
      placeholder={placeholder}
    />
  );
}

export const TERMS_HINT = "A short line ending with “:” prints as a heading.";
