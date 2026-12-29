// src/components/admin/shared/forms/amount-input.tsx
"use client";

import { type InputHTMLAttributes, useState } from "react";
import { cn } from "@/lib/utils";
import { input } from "../styles";

/** A money box that takes decimals as you type ("1,250.5"). */
export function AmountInput({
  value,
  onChange,
  decimals = 2,
  negative = false,
  max = 999_999_999,
  className,
  ...rest
}: {
  value: number;
  onChange: (n: number) => void;
  /** 0 for whole taka, 4 for exchange rates. */
  decimals?: number;
  negative?: boolean;
  max?: number;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "max">) {
  // Whole amounts are taka, so they group in lakhs
  const show = (n: number) =>
    n
      ? n.toLocaleString(decimals ? "en-US" : "en-IN", {
          maximumFractionDigits: decimals,
        })
      : "";
  const [text, setText] = useState(show(value));
  const [seen, setSeen] = useState(value);
  // Follow outside changes without fighting the typing
  if (value !== seen) {
    setSeen(value);
    setText(show(value));
  }
  return (
    <input
      inputMode={negative ? "text" : decimals ? "decimal" : "numeric"}
      autoComplete="off"
      placeholder="0"
      {...rest}
      value={text}
      onChange={(e) => {
        const t = e.target.value
          .replace(decimals ? /[^\d.,-]/g : /[^\d,-]/g, "")
          .replace(negative ? /(?!^)-/g : /-/g, "")
          .replace(/(\..*)\./g, "$1");
        const factor = 10 ** decimals;
        const typed = Number.parseFloat(t.replace(/,/g, "")) || 0;
        const n = Math.max(
          negative ? -max : 0,
          Math.min(max, Math.round(typed * factor) / factor),
        );
        setText(t);
        setSeen(n);
        onChange(n);
      }}
      onBlur={() => setText(show(seen))}
      className={cn(input, "text-right tabular-nums", className)}
    />
  );
}
