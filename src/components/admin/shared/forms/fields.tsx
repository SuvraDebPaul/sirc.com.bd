// src/components/admin/shared/forms/fields.tsx
// Labelled boxes for every back-office form. Each takes what the plain box takes, plus its label,
// error and hint. `onText` gets the typed text; `wide` spans both columns of a two-column grid.
"use client";

import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
import { cn } from "@/lib/utils";
import { area, input } from "../styles";

export function Field({
  id,
  label,
  error,
  hint,
  action,
  wide,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: ReactNode;
  /** At the end of the label's line, e.g. "New brand". */
  action?: ReactNode;
  /** Across both columns. */
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={cn("space-y-1.5", wide && "sm:col-span-2")}
      data-invalid={error ? true : undefined}
    >
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="block text-sm font-medium">
          {label}
        </label>
        {action}
      </div>
      {children}
      {error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground">{hint}</p>
      ) : null}
    </div>
  );
}

type Labelled = {
  id: string;
  label: string;
  error?: string;
  hint?: ReactNode;
  action?: ReactNode;
  wide?: boolean;
};

export function TextField({
  id,
  label,
  error,
  hint,
  action,
  wide,
  onText,
  className,
  children,
  ...box
}: Labelled &
  Omit<InputHTMLAttributes<HTMLInputElement>, "id"> & {
    onText?: (text: string) => void;
    /** After the box, e.g. its list of suggestions. */
    children?: ReactNode;
  }) {
  return (
    <Field {...{ id, label, error, hint, action, wide }}>
      <input
        id={id}
        autoComplete="off"
        aria-invalid={Boolean(error)}
        onChange={onText && ((e) => onText(e.target.value))}
        {...box}
        className={cn(input, className)}
      />
      {children}
    </Field>
  );
}

export function AreaField({
  id,
  label,
  error,
  hint,
  action,
  wide,
  onText,
  className,
  ...box
}: Labelled &
  Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "id"> & {
    onText?: (text: string) => void;
  }) {
  return (
    <Field {...{ id, label, error, hint, action, wide }}>
      <textarea
        id={id}
        aria-invalid={Boolean(error)}
        onChange={onText && ((e) => onText(e.target.value))}
        {...box}
        className={cn(area, className)}
      />
    </Field>
  );
}

export function SelectField({
  id,
  label,
  error,
  hint,
  action,
  wide,
  onText,
  className,
  children,
  ...box
}: Labelled &
  Omit<SelectHTMLAttributes<HTMLSelectElement>, "id"> & {
    onText?: (value: string) => void;
  }) {
  return (
    <Field {...{ id, label, error, hint, action, wide }}>
      <select
        id={id}
        aria-invalid={Boolean(error)}
        onChange={onText && ((e) => onText(e.target.value))}
        {...box}
        className={cn(input, className)}
      >
        {children}
      </select>
    </Field>
  );
}

/** What went wrong with a part of the form that has no box of its own. Nothing without one. */
export const ErrorText = ({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) =>
  children ? (
    <p
      role="alert"
      data-invalid
      className={cn("text-sm text-destructive", className)}
    >
      {children}
    </p>
  ) : null;

/** A number the system gives: shown, not typed. */
export const GivenField = ({
  label,
  value,
}: {
  label: string;
  value: string;
}) => (
  <div className="space-y-1.5">
    <p className="text-sm font-medium">{label}</p>
    <p className="flex h-10 items-center rounded-lg border border-dashed bg-muted/40 px-3 text-sm text-muted-foreground tabular-nums">
      {value}
    </p>
  </div>
);

const small = "grid gap-1 text-[13px] text-muted-foreground";

/** A box with a small label over it, for the lines of a document. */
export const SmallField = ({
  label,
  className,
  children,
}: {
  label: ReactNode;
  className?: string;
  children: ReactNode;
}) => (
  // biome-ignore lint/a11y/noLabelWithoutControl: the box is the child
  <label className={cn(small, className)}>
    {label}
    {children}
  </label>
);

export const SmallText = ({
  label,
  onText,
  ...box
}: InputHTMLAttributes<HTMLInputElement> & {
  label: ReactNode;
  onText: (text: string) => void;
}) => (
  <SmallField label={label}>
    <input
      autoComplete="off"
      onChange={(e) => onText(e.target.value)}
      {...box}
      className={cn(input, "text-foreground")}
    />
  </SmallField>
);

export const SmallArea = ({
  label,
  onText,
  wide,
  ...box
}: TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: ReactNode;
  onText: (text: string) => void;
  wide?: boolean;
}) => (
  <SmallField label={label} className={cn(wide && "sm:col-span-2")}>
    <textarea
      onChange={(e) => onText(e.target.value)}
      {...box}
      className={cn(area, "text-foreground")}
    />
  </SmallField>
);
