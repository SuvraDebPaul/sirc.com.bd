// src/components/admin/move-button.tsx
// Up/down arrow for reordering lists; disabled with a spinner while its form submits.
"use client";

import { ArrowDown, ArrowUp, Loader2 } from "lucide-react";
import { useFormStatus } from "react-dom";

export function MoveButton({
  direction,
  label,
  disabled,
}: {
  direction: "up" | "down";
  label: string;
  disabled?: boolean;
}) {
  const { pending } = useFormStatus();
  const Icon = pending ? Loader2 : direction === "up" ? ArrowUp : ArrowDown;
  return (
    <button
      type="submit"
      disabled={disabled || pending}
      aria-label={label}
      className="grid size-7 place-items-center rounded-md border bg-background text-muted-foreground hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
    >
      <Icon
        className={pending ? "size-3.5 animate-spin" : "size-3.5"}
        aria-hidden="true"
      />
    </button>
  );
}
