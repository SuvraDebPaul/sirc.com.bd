// src/components/forms/field.tsx
// Label + control + error message, wired up for screen readers. Used inside client forms.
"use client";

import { type ComponentProps, type ReactNode, useId } from "react";

export const inputClass =
  "h-11 w-full rounded-lg border bg-background px-3.5 text-[15px] shadow-xs outline-none transition-[box-shadow,border-color] placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-destructive/20";

export type ControlProps = {
  id: string;
  "aria-invalid"?: true;
  "aria-describedby"?: string;
};

export function Field({
  label,
  optional,
  hint,
  error,
  className,
  children,
}: {
  label: string;
  optional?: boolean;
  hint?: string;
  error?: string;
  className?: string;
  children: (props: ControlProps) => ReactNode;
}) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = (error ? errorId : hint ? hintId : "") || undefined;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
        {optional ? (
          <span className="ml-1 font-normal text-muted-foreground">
            (optional)
          </span>
        ) : null}
      </label>
      {children({
        id,
        ...(error ? { "aria-invalid": true } : {}),
        ...(describedBy ? { "aria-describedby": describedBy } : {}),
      })}
      {hint && !error ? (
        <p id={hintId} className="mt-1.5 text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="mt-1.5 text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Red summary line above a form after a failed submit. */
export function FormAlert({ children }: { children: ReactNode }) {
  return (
    <p
      role="alert"
      className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm font-medium text-destructive"
    >
      {children}
    </p>
  );
}

/** A field with one text box: what `Field` takes, and any attribute of an input. */
export const TextInput = ({
  label,
  optional,
  hint,
  error,
  className,
  ...input
}: Omit<ComponentProps<typeof Field>, "children"> &
  Omit<ComponentProps<"input">, "id" | "className">) => (
  <Field {...{ label, optional, hint, error, className }}>
    {(p) => <input {...p} {...input} className={inputClass} />}
  </Field>
);
