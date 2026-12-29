// src/components/admin/shared/delete-record.tsx
// Deleting for good: the confirmation, and the button that opens it.
"use client";

import { Trash2 } from "lucide-react";
import { type ReactNode, useState } from "react";
import { cn } from "@/lib/utils";
import { Dialog, DialogButtons } from "./dialog";
import { Problem } from "./problem";
import { btn } from "./styles";
import { useRun } from "./use-run";

/** Admin-only delete confirmation; `onDelete` redirects on success or returns an error. */
export function DeleteDialog({
  title,
  children,
  onDelete,
  onClose,
}: {
  /** Also the button label, e.g. "Delete article". */
  title: string;
  children: ReactNode;
  onDelete: () => Promise<{ error?: string } | undefined>;
  onClose: () => void;
}) {
  const { run, pending, error } = useRun();
  return (
    <Dialog title={title} onClose={onClose}>
      <div className="space-y-4">
        {children}
        <Problem>{error}</Problem>
        <DialogButtons
          onClose={onClose}
          pending={pending}
          icon={Trash2}
          tone="danger"
          onClick={() => run(onDelete)}
        >
          {title}
        </DialogButtons>
      </div>
    </Dialog>
  );
}

/** Admins: a delete button with its confirmation. `onDelete` redirects when it worked. */
export function DeleteRecord({
  title,
  onDelete,
  children,
}: {
  /** "Delete supplier" */
  title: string;
  onDelete: () => Promise<{ error?: string } | undefined>;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={cn(
          btn,
          "text-destructive hover:border-destructive/40 hover:bg-destructive/5",
        )}
      >
        <Trash2 className="size-4" aria-hidden="true" />
        Delete
      </button>
      {open ? (
        <DeleteDialog
          title={title}
          onClose={() => setOpen(false)}
          onDelete={onDelete}
        >
          <div className="text-sm">{children}</div>
        </DeleteDialog>
      ) : null}
    </>
  );
}
