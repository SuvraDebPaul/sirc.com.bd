// src/components/admin/slide-controls.tsx
// Per-slide buttons on the slider list: move, show/hide and (admins only) remove.
"use client";

import { ArrowDown, ArrowUp, Eye, EyeOff, Loader2, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import {
  deleteFeatured,
  moveFeatured,
  setFeaturedActive,
} from "@/lib/admin/featured-actions";
import { cn } from "@/lib/utils";
import { useConfirm } from "./confirm-dialog";

const iconBtn =
  "grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30";

export function SlideControls({
  id,
  name,
  active,
  first,
  last,
  canDelete,
}: {
  id: string;
  name: string;
  active: boolean;
  first: boolean;
  last: boolean;
  canDelete: boolean;
}) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [confirm, confirmDialog] = useConfirm();

  const run = (fn: () => Promise<unknown>) =>
    start(async () => {
      setError(null);
      const res = (await fn()) as { error?: string } | undefined;
      if (res?.error) setError(res.error);
    });

  return (
    <div className="relative z-10 flex items-center justify-end">
      {pending ? (
        <Loader2
          className="mr-1 size-4 animate-spin text-muted-foreground"
          aria-label="Saving"
        />
      ) : null}
      <button
        type="button"
        className={iconBtn}
        disabled={pending || first}
        onClick={() => run(() => moveFeatured(id, "up"))}
        aria-label={`Move ${name} up`}
      >
        <ArrowUp className="size-4" />
      </button>
      <button
        type="button"
        className={iconBtn}
        disabled={pending || last}
        onClick={() => run(() => moveFeatured(id, "down"))}
        aria-label={`Move ${name} down`}
      >
        <ArrowDown className="size-4" />
      </button>
      <button
        type="button"
        className={iconBtn}
        disabled={pending}
        onClick={() => run(() => setFeaturedActive(id, !active))}
        aria-label={active ? `Hide ${name}` : `Show ${name}`}
        title={active ? "Hide from the slider" : "Show in the slider"}
      >
        {active ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
      </button>
      {canDelete ? (
        <button
          type="button"
          className={cn(
            iconBtn,
            "hover:bg-destructive/10 hover:text-destructive",
          )}
          disabled={pending}
          onClick={async () => {
            if (
              await confirm({
                title: "Remove slide",
                message: (
                  <>
                    This removes <strong>{name}</strong> from the home-page
                    slider.
                  </>
                ),
                details: [
                  "Its photo is deleted unless another slide uses it. The products shown as its models stay in the catalogue.",
                ],
                tip: "To keep the slide for later, hide it with the eye button instead.",
                irreversible: true,
                confirmLabel: "Remove slide",
                tone: "danger",
              })
            ) {
              run(() => deleteFeatured(id));
            }
          }}
          aria-label={`Remove ${name} from the slider`}
        >
          <Trash2 className="size-4" />
        </button>
      ) : null}
      {error ? (
        <p
          role="alert"
          className="absolute top-full right-0 text-xs text-destructive"
        >
          {error}
        </p>
      ) : null}
      {confirmDialog}
    </div>
  );
}
