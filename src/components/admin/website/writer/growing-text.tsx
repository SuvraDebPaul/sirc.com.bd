// src/components/admin/website/writer/growing-text.tsx
// A line of the article that's typed where it stands, like its title. It grows with the text:
// an unseen copy gives the box its height.
"use client";

import { cn } from "@/lib/utils";

export function GrowingText({
  label,
  value,
  error,
  look,
  onText,
  onDone,
  ...box
}: {
  id?: string;
  /** Leave out when another box already sends it with the form. */
  name?: string;
  /** What it's for, shown while it's empty. */
  label: string;
  value: string;
  error?: string;
  maxLength: number;
  /** The look of the text. */
  look: string;
  /** The cursor starts here. */
  autoFocus?: boolean;
  onText: (text: string) => void;
  /** Enter goes on to what's below. */
  onDone: () => void;
}) {
  return (
    <div data-invalid={error ? true : undefined}>
      <div className="grid *:col-start-1 *:row-start-1">
        <span
          aria-hidden="true"
          className={cn(look, "invisible break-words whitespace-pre-wrap")}
        >
          {value || label}{" "}
        </span>
        <textarea
          {...box}
          aria-label={label}
          aria-invalid={Boolean(error)}
          placeholder={label}
          value={value}
          rows={1}
          autoComplete="off"
          onChange={(e) => onText(e.target.value.replace(/\s*\n\s*/g, " "))}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            onDone();
          }}
          className={cn(
            look,
            "resize-none overflow-hidden bg-transparent outline-none placeholder:text-muted-foreground/50",
          )}
        />
      </div>
      {error ? <p className="mt-2 text-sm text-destructive">{error}</p> : null}
    </div>
  );
}
