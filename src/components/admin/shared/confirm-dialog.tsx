// src/components/admin/shared/confirm-dialog.tsx
// Styled replacement for window.confirm(). Use the hook in a client component:
//
//   const [confirm, confirmDialog] = useConfirm();
//   if (await confirm({ title: "Delete photo", message: "…", tone: "danger" })) …
//   return <>…{confirmDialog}</>;
"use client";

import { AlertTriangle, Info, Lightbulb, Trash2 } from "lucide-react";
import { type ReactNode, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { Dialog } from "./dialog";
import { btn, danger, primary } from "./styles";

export type ConfirmOptions = {
  title: string;
  /** The main sentence, e.g. “This permanently deletes …”. */
  message: ReactNode;
  /** Consequences, shown as bullets under the message. */
  details?: ReactNode[];
  /** A gentler alternative, shown in a grey tip under the warning. */
  tip?: ReactNode;
  /** Adds “This can't be undone.” */
  irreversible?: boolean;
  confirmLabel: string;
  /** The dismiss button; “Cancel” unless that would be confusing. */
  cancelLabel?: string;
  /** danger: red box and button. default: neutral box, red-brand button. */
  tone?: "danger" | "default";
};

export function useConfirm() {
  const [options, setOptions] = useState<ConfirmOptions | null>(null);
  const resolver = useRef<((ok: boolean) => void) | null>(null);

  const confirm = (opts: ConfirmOptions) =>
    new Promise<boolean>((resolve) => {
      resolver.current?.(false);
      resolver.current = resolve;
      setOptions(opts);
    });

  const settle = (ok: boolean) => {
    resolver.current?.(ok);
    resolver.current = null;
    setOptions(null);
  };

  const dialog = options ? (
    <ConfirmDialog
      {...options}
      onCancel={() => settle(false)}
      onConfirm={() => settle(true)}
    />
  ) : null;

  return [confirm, dialog] as const;
}

function ConfirmDialog({
  title,
  message,
  details,
  tip,
  irreversible,
  confirmLabel,
  cancelLabel = "Cancel",
  tone = "default",
  onCancel,
  onConfirm,
}: ConfirmOptions & { onCancel: () => void; onConfirm: () => void }) {
  const isDanger = tone === "danger";
  const Icon = isDanger ? AlertTriangle : Info;
  return (
    <Dialog title={title} onClose={onCancel}>
      <div className="space-y-4">
        <div
          className={cn(
            "flex gap-3 rounded-xl border p-4 text-sm",
            isDanger
              ? "border-destructive/30 bg-destructive/5"
              : "border-sky-600/20 bg-sky-50/70",
          )}
        >
          <Icon
            className={cn(
              "mt-0.5 size-5 shrink-0",
              isDanger ? "text-destructive" : "text-sky-600",
            )}
            aria-hidden="true"
          />
          <div className="min-w-0 space-y-2">
            <p>{message}</p>
            {details?.length ? (
              <ul className="list-disc space-y-1 pl-5 text-muted-foreground">
                {details.map((d, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: a fixed list built once per dialog
                  <li key={i}>{d}</li>
                ))}
              </ul>
            ) : null}
            {irreversible ? (
              <p className="font-medium">This can't be undone.</p>
            ) : null}
          </div>
        </div>
        {tip ? (
          <p className="flex gap-2.5 rounded-xl bg-muted/50 p-3 text-sm text-muted-foreground">
            <Lightbulb className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{tip}</span>
          </p>
        ) : null}
        <div className="flex flex-wrap items-center justify-end gap-3 border-t pt-4">
          <button type="button" onClick={onCancel} className={btn}>
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={isDanger ? danger : primary}
          >
            {isDanger && irreversible ? (
              <Trash2 className="size-4" aria-hidden="true" />
            ) : null}
            {confirmLabel}
          </button>
        </div>
      </div>
    </Dialog>
  );
}
