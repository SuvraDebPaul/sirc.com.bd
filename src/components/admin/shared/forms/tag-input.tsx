// src/components/admin/shared/forms/tag-input.tsx
// A box for several short names, such as an article's tags: each becomes a chip on Enter or a
// comma, and those in use already are suggested while typing. Sent with commas between them.
"use client";

import { X } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { input } from "../styles";
import { Field } from "./fields";

const plain = (text: string) => text.trim().replace(/\s+/g, " ");
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export function TagInput({
  id,
  name,
  label,
  hint,
  error,
  value,
  known,
  max,
  maxLength,
  onChange,
}: {
  id: string;
  name: string;
  label: string;
  hint?: string;
  error?: string;
  value: string[];
  /** Those in use already, the most used first. */
  known: string[];
  max: number;
  /** Of each one. */
  maxLength: number;
  onChange: (value: string[]) => void;
}) {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const full = value.length >= max;
  const has = (tag: string) => value.some((v) => same(v, tag));
  const typed = plain(text);
  const found = known
    .filter((k) => !has(k) && k.toLowerCase().includes(typed.toLowerCase()))
    .slice(0, 8);

  const add = (names: string[]) => {
    const next = [...value];
    for (const raw of names) {
      const tag = plain(raw).slice(0, maxLength);
      if (!tag || next.length >= max || next.some((v) => same(v, tag)))
        continue;
      next.push(known.find((k) => same(k, tag)) ?? tag);
    }
    setText("");
    if (next.length !== value.length) onChange(next);
  };

  return (
    <Field
      id={id}
      label={label}
      error={error}
      hint={full ? `That's the most, ${max}.` : hint}
    >
      {/* What is typed but not turned into a chip yet counts too */}
      <input
        type="hidden"
        name={name}
        value={[...value, typed].filter(Boolean).join(", ")}
      />
      {value.length ? (
        <ul className="flex flex-wrap gap-1.5">
          {value.map((tag) => (
            <li
              key={tag}
              className="flex min-w-0 items-center rounded-full border bg-background py-0.5 pr-0.5 pl-2.5 text-[13px]"
            >
              <span className="truncate">{tag}</span>
              <button
                type="button"
                aria-label={`Remove ${tag}`}
                onClick={() => onChange(value.filter((v) => v !== tag))}
                className="ml-0.5 grid size-6 shrink-0 place-items-center rounded-full text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary/40"
              >
                <X className="size-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {full ? null : (
        <div className="relative">
          <input
            id={id}
            value={text}
            placeholder={value.length ? "Add another" : "Type a tag"}
            autoComplete="off"
            aria-invalid={Boolean(error)}
            onFocus={() => setOpen(true)}
            onBlur={() => {
              setOpen(false);
              add([text]);
            }}
            onChange={(e) => {
              setOpen(true);
              const parts = e.target.value.split(",");
              if (parts.length > 1) add(parts);
              else setText(e.target.value);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add([text]);
              } else if (e.key === "Escape") setOpen(false);
              else if (e.key === "Backspace" && !text && value.length)
                onChange(value.slice(0, -1));
            }}
            className={input}
          />
          {open && found.length ? (
            <ul
              aria-label="Tags in use"
              className="absolute inset-x-0 top-full z-30 mt-1.5 max-h-56 overflow-y-auto rounded-xl border bg-background p-1 shadow-xl"
            >
              {found.map((tag) => (
                <li key={tag}>
                  <button
                    type="button"
                    tabIndex={-1}
                    // Keep focus in the box so typing can go on
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => add([tag])}
                    className={cn(
                      "w-full truncate rounded-lg px-2.5 py-2 text-left text-sm hover:bg-primary/[0.06]",
                    )}
                  >
                    {tag}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      )}
    </Field>
  );
}
