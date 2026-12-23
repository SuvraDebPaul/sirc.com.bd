// src/components/admin/money-accounts.tsx
// Settings → Invoices & payments: the accounts payments are received into. Sits inside the
// settings <form>, so its inputs have no name, its buttons are type="button" and its edits
// save on their own (they don't mark the settings form as changed).
"use client";

import {
  Banknote,
  Check,
  Landmark,
  Loader2,
  Pencil,
  Plus,
  Smartphone,
  Trash2,
  X,
} from "lucide-react";
import { useState, useTransition } from "react";
import {
  deleteMoneyAccount,
  saveMoneyAccount,
  setMoneyAccountActive,
} from "@/lib/admin/money-account-actions";
import type { MoneyAccountRow } from "@/lib/admin/money-accounts";
import { cn } from "@/lib/utils";
import { useConfirm } from "./confirm-dialog";
import { btn, input, primary } from "./styles";

const kinds = [
  { value: "CASH", label: "Cash", icon: Banknote },
  { value: "BANK", label: "Bank", icon: Landmark },
  { value: "MOBILE", label: "Mobile wallet", icon: Smartphone },
] as const;

type Draft = { id: string | null; name: string; kind: string; details: string };

export function MoneyAccounts({ accounts }: { accounts: MoneyAccountRow[] }) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [confirm, confirmDialog] = useConfirm();

  const run = (fn: () => Promise<{ ok?: boolean; error?: string }>) =>
    start(async () => {
      const res = await fn();
      if (res.error) setError(res.error);
      else {
        setError(null);
        setDraft(null);
      }
    });

  const editor = (d: Draft) => (
    <div className="grid gap-3 rounded-xl border bg-muted/20 p-3 sm:grid-cols-[1fr_10rem]">
      <input
        aria-label="Account name"
        placeholder="e.g. City Bank – current account"
        value={d.name}
        maxLength={60}
        onChange={(e) => setDraft({ ...d, name: e.target.value })}
        className={input}
        // biome-ignore lint/a11y/noAutofocus: opened by the user's click
        autoFocus
      />
      <select
        aria-label="Kind"
        value={d.kind}
        onChange={(e) => setDraft({ ...d, kind: e.target.value })}
        className={input}
      >
        {kinds.map((k) => (
          <option key={k.value} value={k.value}>
            {k.label}
          </option>
        ))}
      </select>
      <input
        aria-label="Details"
        placeholder="Account or wallet number, branch (staff only)"
        value={d.details}
        maxLength={200}
        onChange={(e) => setDraft({ ...d, details: e.target.value })}
        className={cn(input, "sm:col-span-2")}
      />
      <div className="flex gap-2 sm:col-span-2">
        <button
          type="button"
          disabled={pending}
          onClick={() => run(() => saveMoneyAccount(d))}
          className={primary}
        >
          {pending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : (
            <Check className="size-4" aria-hidden="true" />
          )}
          {d.id ? "Save account" : "Add account"}
        </button>
        <button
          type="button"
          onClick={() => {
            setDraft(null);
            setError(null);
          }}
          className={btn}
        >
          <X className="size-4" aria-hidden="true" />
          Cancel
        </button>
      </div>
    </div>
  );

  return (
    // Typing here isn't a change to the settings form
    <fieldset
      className="grid gap-3 rounded-xl border p-4"
      onChange={(e) => e.stopPropagation()}
    >
      <legend className="px-1 text-sm font-semibold">
        Deposit to accounts
      </legend>
      <p className="-mt-1 text-sm text-muted-foreground">
        Picked when recording a payment. Accounts already used can only be
        switched off. Changes here save straight away. What&apos;s in each
        account is under Money accounts.
      </p>
      <ul className="divide-y rounded-xl border">
        {accounts.map((a) => {
          const Kind = kinds.find((k) => k.value === a.kind)?.icon ?? Landmark;
          if (draft?.id === a.id)
            return (
              <li key={a.id} className="p-2">
                {editor(draft)}
              </li>
            );
          return (
            <li
              key={a.id}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5",
                !a.isActive && "opacity-60",
              )}
            >
              <Kind
                className="size-4 shrink-0 text-muted-foreground"
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">
                  {a.name}
                  {a.isActive ? null : (
                    <span className="ml-2 text-xs font-normal text-muted-foreground">
                      Off
                    </span>
                  )}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {[
                    a.details,
                    a.used
                      ? `Used ${a.used} ${a.used === 1 ? "time" : "times"}`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ") || "Not used yet"}
                </p>
              </div>
              <button
                type="button"
                disabled={pending}
                onClick={() =>
                  run(() => setMoneyAccountActive(a.id, !a.isActive))
                }
                className="rounded-lg px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                {a.isActive ? "Switch off" : "Switch on"}
              </button>
              <button
                type="button"
                aria-label={`Edit ${a.name}`}
                onClick={() =>
                  setDraft({
                    id: a.id,
                    name: a.name,
                    kind: a.kind,
                    details: a.details ?? "",
                  })
                }
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <Pencil className="size-4" aria-hidden="true" />
              </button>
              {a.used ? null : (
                <button
                  type="button"
                  aria-label={`Delete ${a.name}`}
                  disabled={pending}
                  onClick={async () => {
                    if (
                      await confirm({
                        title: "Delete account",
                        message: (
                          <>
                            Delete <strong>{a.name}</strong>? No payments were
                            received into it.
                          </>
                        ),
                        confirmLabel: "Delete",
                        tone: "danger",
                      })
                    )
                      run(() => deleteMoneyAccount(a.id));
                  }}
                  className="rounded-lg p-1.5 text-muted-foreground hover:bg-red-50 hover:text-red-700"
                >
                  <Trash2 className="size-4" aria-hidden="true" />
                </button>
              )}
            </li>
          );
        })}
        {accounts.length ? null : (
          <li className="px-3 py-4 text-sm text-muted-foreground">
            No accounts yet.
          </li>
        )}
      </ul>
      {draft && !draft.id ? (
        editor(draft)
      ) : (
        <button
          type="button"
          onClick={() =>
            setDraft({ id: null, name: "", kind: "BANK", details: "" })
          }
          className={cn(btn, "justify-self-start")}
        >
          <Plus className="size-4" aria-hidden="true" />
          Add account
        </button>
      )}
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
      {confirmDialog}
    </fieldset>
  );
}
