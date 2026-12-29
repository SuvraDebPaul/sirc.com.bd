// src/components/admin/shared/dialog.tsx
// Modal dialog on the native <dialog> element: focus is trapped, Esc and a click on the
// backdrop close it, and the rest of the page is inert while it's open.
// Mount it only while open ({open ? <Dialog …/> : null}).
//
// It renders into <body>, so it can be used from inside another form (e.g. "New brand"
// on the product form) without nesting forms. Its input and submit events are stopped
// here so they don't reach that outer form (React events bubble through portals).
"use client";

import { type LucideIcon, X } from "lucide-react";
import {
  type ReactNode,
  type SyntheticEvent,
  useEffect,
  useId,
  useRef,
} from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import { BusyIcon } from "./busy-icon";
import { Problem } from "./problem";
import { btn, danger, primary } from "./styles";

const stop = (e: SyntheticEvent) => e.stopPropagation();

export function Dialog({
  title,
  description,
  onClose,
  children,
  className,
}: {
  title: string;
  description?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    // showModal() focuses the close button; start in the first field instead
    dialog
      ?.querySelector<HTMLElement>(
        "[data-dialog-body] :is(input:not([type=hidden]), select, textarea)",
      )
      ?.focus();
    return () => dialog?.close();
  }, []);

  return createPortal(
    // biome-ignore lint/a11y/useKeyWithClickEvents: backdrop click; keyboard users close with Esc (onCancel)
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      // A click on the backdrop lands on the <dialog> itself
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      onChange={stop}
      onInput={stop}
      onSubmit={stop}
      className={cn(
        "m-auto max-h-[calc(100dvh-2rem)] w-[min(34rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl border bg-background p-0 text-foreground shadow-2xl backdrop:bg-black/40 backdrop:backdrop-blur-[2px]",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-4 border-b px-5 py-4">
        <div className="min-w-0">
          <h2 id={titleId} className="font-heading text-lg font-semibold">
            {title}
          </h2>
          {description ? (
            <div className="mt-0.5 text-sm text-muted-foreground">
              {description}
            </div>
          ) : null}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="-mr-1 grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
      <div data-dialog-body className="p-5">
        {children}
      </div>
    </dialog>,
    document.body,
  );
}

/** Cancel and the action, under a line at the end of a dialog. */
export const DialogButtons = ({
  onClose,
  pending = false,
  disabled = pending,
  error,
  icon,
  tone,
  onClick,
  children,
}: {
  onClose: () => void;
  pending?: boolean;
  disabled?: boolean;
  /** What went wrong with the last try. */
  error?: string | null;
  icon?: LucideIcon;
  tone?: "danger";
  /** Left out, the button submits the form it's in. */
  onClick?: () => void;
  /** The button's label. */
  children: ReactNode;
}) => (
  <div className="flex flex-wrap items-center justify-end gap-3 border-t pt-4">
    {pending ? null : <Problem className="mr-auto">{error}</Problem>}
    <button type="button" onClick={onClose} className={btn}>
      Cancel
    </button>
    <button
      type={onClick ? "button" : "submit"}
      disabled={disabled}
      onClick={onClick}
      className={tone === "danger" ? danger : primary}
    >
      <BusyIcon busy={pending} icon={icon} />
      {children}
    </button>
  </div>
);
