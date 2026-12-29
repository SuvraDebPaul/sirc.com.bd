// src/components/admin/website/slide-limit.tsx
// How many slides the home page shows at most, on the Home slider page. Admins change it
// right there.
"use client";

import { Popover } from "radix-ui";
import { useState, useTransition } from "react";
import { FigureBox } from "@/components/admin/shared/lists/figure-cards";
import { input, primary } from "@/components/admin/shared/styles";
import { saveSlideLimit } from "@/lib/admin/website/slide-actions";
import { SLIDE_LIMIT } from "@/lib/catalog/hero-slots";
import { answered } from "@/lib/forms/answered";
import { cn } from "@/lib/utils";

export function SlideLimit({
  max,
  showing,
  canChange,
}: {
  max: number;
  /** Slides on the home page now. */
  showing: number;
  canChange: boolean;
}) {
  const room = Math.max(0, max - showing);
  return (
    <FigureBox label="Slides at most" value={max}>
      {room ? `Room for ${room} more` : "No room for more"}
      {canChange ? <ChangeLimit max={max} showing={showing} /> : null}
    </FigureBox>
  );
}

function ChangeLimit({ max, showing }: { max: number; showing: number }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState("");
  const [saving, startSaving] = useTransition();

  const n = /^\d{1,2}$/.test(typed.trim()) ? Number(typed) : 0;
  const tooMany = n >= SLIDE_LIMIT.min ? Math.max(0, showing - n) : 0;

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        setTyped(String(max));
        setError("");
      }}
    >
      <Popover.Trigger className="rounded font-medium text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring/60">
        Change
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={8}
          collisionPadding={12}
          aria-label="Slides on the home page"
          className="z-50 w-80 max-w-[calc(100vw-1.5rem)] rounded-2xl border bg-background p-4 shadow-xl outline-none data-open:animate-in data-open:fade-in-0 data-open:slide-in-from-top-1"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              startSaving(async () => {
                const result = await answered(saveSlideLimit)(typed);
                if (result.error) setError(result.error);
                else setOpen(false);
              });
            }}
          >
            <label htmlFor="slide-limit" className="font-heading font-semibold">
              Slides on the home page, at most
            </label>
            <div className="mt-3 flex gap-2">
              <input
                id="slide-limit"
                inputMode="numeric"
                autoComplete="off"
                maxLength={2}
                value={typed}
                onChange={(e) => {
                  setTyped(e.target.value);
                  setError("");
                }}
                aria-invalid={error ? true : undefined}
                aria-describedby="slide-limit-note"
                className={cn(input, "tabular-nums")}
              />
              <button
                type="submit"
                disabled={saving}
                className={cn(primary, "shrink-0")}
              >
                {saving ? "Saving…" : "Save"}
              </button>
            </div>
            <p
              id="slide-limit-note"
              aria-live="polite"
              className={cn(
                "mt-2.5 text-[13px] text-muted-foreground",
                tooMany && "text-amber-800",
                error && "text-destructive",
              )}
            >
              {error ||
                (tooMany
                  ? `${showing} are on the home page now. The last ${tooMany === 1 ? "one" : tooMany} will be hidden, not deleted.`
                  : `From ${SLIDE_LIMIT.min} to ${SLIDE_LIMIT.max}. Hidden slides don't count.`)}
            </p>
          </form>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
