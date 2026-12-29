// src/components/admin/shared/forms/suggest-input.tsx
"use client";

import { Check, ChevronDown } from "lucide-react";
import { type InputHTMLAttributes, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { input } from "../styles";

/** A text box with ready-made texts: the button (or arrow down) lists them, any text is allowed. */
export function SuggestInput({
  id,
  value,
  options,
  invalid,
  listLabel,
  onChange,
  ...box
}: Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "id" | "value" | "onChange" | "list"
> & {
  id: string;
  value: string;
  options: string[];
  invalid: boolean;
  /** What the list holds, e.g. "contacts on file". */
  listLabel: string;
  onChange: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const boxRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = `${id}-options`;

  useEffect(() => {
    const close = (e: PointerEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);

  const show = () => {
    setActive(options.indexOf(value));
    setOpen(true);
  };
  const pick = (o: string) => {
    onChange(o);
    setOpen(false);
  };
  const showList = open && options.length > 0;

  return (
    <div ref={boxRef} className="relative">
      <input
        ref={inputRef}
        id={id}
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="none"
        aria-activedescendant={
          showList && active >= 0 ? `${listId}-${active}` : undefined
        }
        aria-invalid={invalid}
        autoComplete="off"
        {...box}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(false);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            if (showList) setActive((a) => Math.min(a + 1, options.length - 1));
            else show();
          } else if (e.key === "ArrowUp" && showList) {
            e.preventDefault();
            setActive((a) => Math.max(a - 1, 0));
          } else if (e.key === "Enter" && showList) {
            e.preventDefault();
            if (options[active]) pick(options[active]);
          } else if (e.key === "Escape" || e.key === "Tab") setOpen(false);
        }}
        className={cn(input, options.length && "pr-10")}
      />
      {options.length ? (
        <button
          type="button"
          tabIndex={-1}
          aria-label={`Show ${listLabel}`}
          onClick={() => {
            if (open) setOpen(false);
            else show();
            inputRef.current?.focus();
          }}
          className="absolute inset-y-0 right-0 grid w-10 place-items-center text-muted-foreground hover:text-foreground"
        >
          <ChevronDown
            className={cn("size-4 transition-transform", open && "rotate-180")}
            aria-hidden="true"
          />
        </button>
      ) : null}
      {showList ? (
        <div
          id={listId}
          role="listbox"
          aria-label={listLabel}
          className="absolute inset-x-0 top-full z-30 mt-1.5 max-h-64 overflow-y-auto rounded-xl border bg-background p-1 shadow-xl"
        >
          {options.map((o, i) => (
            <button
              key={o}
              id={`${listId}-${i}`}
              type="button"
              role="option"
              tabIndex={-1}
              aria-selected={o === value}
              onMouseEnter={() => setActive(i)}
              // Keep focus in the box so typing can go on
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(o)}
              className={cn(
                "flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-sm",
                i === active && "bg-primary/[0.06]",
              )}
            >
              <span className="min-w-0 truncate">{o}</span>
              {o === value ? (
                <Check
                  className="size-4 shrink-0 text-primary"
                  aria-hidden="true"
                />
              ) : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
