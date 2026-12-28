// src/components/admin/money-accounts.tsx
// Settings → Money & expenses: the accounts payments go into. Sits inside the settings
// <form>, so its inputs have no name, its buttons are type="button" and its edits save on
// their own (they don't mark the settings form as changed).
"use client";

import { Loader2 } from "lucide-react";
import { useId, useState, useTransition } from "react";
import {
  deleteMoneyAccount,
  saveMoneyAccount,
  setMoneyAccountActive,
} from "@/lib/admin/money-account-actions";
import type { MoneyAccountRow } from "@/lib/admin/money-accounts";
import { plural } from "@/lib/todo/todo";
import { cn } from "@/lib/utils";
import { useConfirm } from "./confirm-dialog";
import { Field } from "./content-form-parts";
import { FormSection } from "./purchase-parts";
import { btn, input, primary } from "./styles";
import { Pill } from "./ui";

const kinds = [
  { value: "CASH", label: "Cash" },
  { value: "BANK", label: "Bank account" },
  { value: "MOBILE", label: "Mobile wallet" },
] as const;

const textButton =
  "h-8 rounded-lg px-2.5 text-[13px] font-medium text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 disabled:opacity-50";

type Draft = { id: string | null; name: string; kind: string; details: string };

export function MoneyAccounts({ accounts }: { accounts: MoneyAccountRow[] }) {
  const uid = useId();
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
  const close = () => {
    setDraft(null);
    setError(null);
  };

  const editor = (d: Draft) => (
    // biome-ignore lint/a11y/noStaticElementInteractions: Enter in a box saves the account, not the settings form around it
    <div
      onKeyDown={(e) => {
        if (e.key !== "Enter" || !(e.target instanceof HTMLInputElement))
          return;
        e.preventDefault();
        if (!pending) run(() => saveMoneyAccount(d));
      }}
      className="grid gap-4 rounded-xl bg-muted/40 p-4 sm:grid-cols-[minmax(0,1fr)_12rem]"
    >
      <Field id={`${uid}-name`} label="Account name">
        <input
          id={`${uid}-name`}
          placeholder="e.g. City Bank, current account"
          value={d.name}
          maxLength={60}
          onChange={(e) => setDraft({ ...d, name: e.target.value })}
          className={input}
          // biome-ignore lint/a11y/noAutofocus: opened by the user's click
          autoFocus
        />
      </Field>
      <Field id={`${uid}-kind`} label="Kind">
        <select
          id={`${uid}-kind`}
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
      </Field>
      <div className="sm:col-span-2">
        <Field
          id={`${uid}-details`}
          label="Number and branch"
          hint="Only staff see this."
        >
          <input
            id={`${uid}-details`}
            value={d.details}
            maxLength={200}
            onChange={(e) => setDraft({ ...d, details: e.target.value })}
            className={input}
          />
        </Field>
      </div>
      <div className="flex gap-2 sm:col-span-2">
        <button
          type="button"
          disabled={pending}
          onClick={() => run(() => saveMoneyAccount(d))}
          className={primary}
        >
          {pending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : null}
          {d.id ? "Save account" : "Add account"}
        </button>
        <button type="button" onClick={close} className={cn(btn, "h-10")}>
          Cancel
        </button>
      </div>
    </div>
  );

  return (
    // Typing here isn't a change to the settings form
    <div onChange={(e) => e.stopPropagation()}>
      <FormSection
        title="Your accounts"
        description="Where payments go in and out. Changes here are saved straight away."
        actions={
          draft && !draft.id ? null : (
            <button
              type="button"
              onClick={() => {
                setError(null);
                setDraft({ id: null, name: "", kind: "BANK", details: "" });
              }}
              className={btn}
            >
              Add account
            </button>
          )
        }
      >
        {draft && !draft.id ? (
          <div className="mb-3">{editor(draft)}</div>
        ) : null}
        <ul className="-my-2 divide-y divide-border/60">
          {accounts.map((a) =>
            draft?.id === a.id ? (
              <li key={a.id} className="py-3">
                {editor(draft)}
              </li>
            ) : (
              <li
                key={a.id}
                className="flex flex-wrap items-center gap-x-4 gap-y-1.5 py-3"
              >
                <div className="min-w-0 flex-1 basis-52">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                    {a.name}
                    {a.isActive ? null : <Pill tone="gray">Switched off</Pill>}
                  </p>
                  <p className="text-[13px] text-muted-foreground">
                    {[
                      kinds.find((k) => k.value === a.kind)?.label,
                      a.details,
                      a.used
                        ? `used ${plural(a.used, "time")}`
                        : "not used yet",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <div className="-ml-2.5 flex items-center">
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setDraft({
                        id: a.id,
                        name: a.name,
                        kind: a.kind,
                        details: a.details ?? "",
                      });
                    }}
                    className={textButton}
                  >
                    Edit<span className="sr-only"> {a.name}</span>
                  </button>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() =>
                      run(() => setMoneyAccountActive(a.id, !a.isActive))
                    }
                    className={textButton}
                  >
                    {a.isActive ? "Switch off" : "Switch on"}
                    <span className="sr-only"> {a.name}</span>
                  </button>
                  {/* One with payments can only be switched off */}
                  {a.used ? null : (
                    <button
                      type="button"
                      disabled={pending}
                      onClick={async () => {
                        if (
                          await confirm({
                            title: "Delete account",
                            message: (
                              <>
                                Delete <strong>{a.name}</strong>? No payments
                                went into it.
                              </>
                            ),
                            confirmLabel: "Delete",
                            tone: "danger",
                          })
                        )
                          run(() => deleteMoneyAccount(a.id));
                      }}
                      className={cn(
                        textButton,
                        "hover:bg-red-50 hover:text-red-700",
                      )}
                    >
                      Delete<span className="sr-only"> {a.name}</span>
                    </button>
                  )}
                </div>
              </li>
            ),
          )}
          {accounts.length || draft ? null : (
            <li className="py-3 text-sm text-muted-foreground">
              No accounts yet. Add your bank, cash and bKash.
            </li>
          )}
        </ul>
        {error ? (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {error}
          </p>
        ) : null}
        {confirmDialog}
      </FormSection>
    </div>
  );
}
