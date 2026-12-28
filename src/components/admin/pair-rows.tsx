// src/components/admin/pair-rows.tsx
// Rows of a name and a sentence or two about it: the jobs of a solution area, the steps and
// questions of a service, the needs of an industry. A copied list pastes as rows of its own.
"use client";

import type { KeyboardEvent } from "react";
import { splitServiceLine } from "@/config/menus/solutions-menu";
import type { Pair } from "@/lib/content/pairs";
import { cn } from "@/lib/utils";
import { growing, oneLine, RowTools, useRows } from "./row-tools";
import { btn } from "./styles";

type Box = { label: string; placeholder: string; max: number };

const blank: Pair = { title: "", body: "" };

/** A line written as "Name: explanation". */
export const pairOf = (line: string): Pair => {
  const { name, text } = splitServiceLine(line);
  return { title: name, body: text };
};

/** Each line that ends with a question mark, with the lines below it as the answer. */
export function questionsIn(lines: string[]): Pair[] {
  const found: Pair[] = [];
  for (const line of lines) {
    const last = found.at(-1);
    if (line.endsWith("?")) found.push({ title: line, body: "" });
    else if (last) last.body = `${last.body} ${line}`.trim();
  }
  return found;
}

export function PairRows({
  word,
  name,
  text,
  max,
  initial,
  onChange,
  read = (lines) => lines.map(pairOf),
  under,
  numbered,
  hint,
}: {
  /** "job" */
  word: string;
  /** The two boxes of a row. */
  name: Box;
  text: Box;
  max: number;
  initial: Pair[];
  onChange: (rows: Pair[]) => void;
  /** Makes rows of the lines that are pasted. */
  read?: (lines: string[]) => Pair[];
  /** The text below the name instead of beside it. */
  under?: boolean;
  numbered?: boolean;
  /** What pasting a list does. */
  hint: string;
}) {
  const { rows, list, add, update, split, remove, move } = useRows(
    initial,
    onChange,
  );
  const room = max - rows.length;
  /** Enter goes on to the next row instead of starting a line in this one. */
  const next =
    (i: number, r: Pair) => (e: KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key !== "Enter") return;
      e.preventDefault();
      if (i === rows.length - 1 && r.title.trim() && room > 0) add(blank);
    };
  return (
    <div className="space-y-4">
      {rows.length ? (
        <ul ref={list} className={under ? "space-y-4" : "space-y-2"}>
          {rows.map((r, i) => (
            <li
              key={r.key}
              data-row={r.key}
              className={cn(
                "group grid gap-2 max-sm:border-b max-sm:border-border/60 max-sm:pb-3 sm:items-start",
                under
                  ? "sm:grid-cols-[minmax(0,1fr)_auto]"
                  : numbered
                    ? "sm:grid-cols-[1.25rem_minmax(0,2fr)_minmax(0,3fr)_auto]"
                    : "sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto]",
              )}
            >
              {numbered ? (
                <span
                  aria-hidden="true"
                  className="pt-2.5 text-sm text-muted-foreground tabular-nums max-sm:hidden"
                >
                  {i + 1}
                </span>
              ) : null}
              <textarea
                rows={1}
                aria-label={`${name.label} ${i + 1}`}
                placeholder={name.placeholder}
                value={r.title}
                maxLength={name.max}
                onChange={(e) =>
                  update(r.key, { title: oneLine(e.target.value) })
                }
                onPaste={(e) => {
                  const lines = e.clipboardData
                    .getData("text")
                    .split(/\r?\n/)
                    .map((l) =>
                      l
                        .replace(/^\s*(?:[•●▪]\s*|[*-]\s+|\d{1,2}[.)]\s+)/, "")
                        .trim(),
                    )
                    .filter(Boolean);
                  // One line goes in the box as usual
                  if (lines.length < 2 || r.title.trim()) return;
                  const into = read(lines).slice(0, room + 1);
                  if (!into.length) return;
                  e.preventDefault();
                  split(
                    r.key,
                    into.map((p) => ({
                      title: p.title.slice(0, name.max),
                      body: p.body.slice(0, text.max),
                    })),
                  );
                }}
                onKeyDown={next(i, r)}
                className={cn(growing, "font-medium")}
              />
              <textarea
                rows={1}
                aria-label={`${text.label} ${i + 1}`}
                placeholder={text.placeholder}
                value={r.body}
                maxLength={text.max}
                onChange={(e) =>
                  update(r.key, { body: oneLine(e.target.value) })
                }
                onKeyDown={next(i, r)}
                className={growing}
              />
              <div className={under ? "sm:col-start-2 sm:row-start-1" : ""}>
                <RowTools
                  name={`${word} ${i + 1}`}
                  first={i === 0}
                  last={i === rows.length - 1}
                  onMove={(by) => move(i, by)}
                  onRemove={() => remove(r.key)}
                />
              </div>
            </li>
          ))}
        </ul>
      ) : null}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          type="button"
          disabled={room <= 0}
          onClick={() => add(blank)}
          className={btn}
        >
          Add a {word}
        </button>
        <p className="text-xs text-muted-foreground">
          {rows.length} of {max}. {hint}
        </p>
      </div>
    </div>
  );
}
