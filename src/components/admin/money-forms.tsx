// src/components/admin/money-forms.tsx
// Record a money movement (transfer, owner's money, loan, tax paid, equipment), and set the
// day the books start with what each account had in it.
"use client";

import {
  type ReactNode,
  startTransition,
  useActionState,
  useId,
  useState,
} from "react";
import type { DocSaveState } from "@/lib/admin/document-input";
import {
  deleteMoneyMove,
  saveMoneyMove,
  saveStartingBalances,
} from "@/lib/admin/money-actions";
import {
  type MoneyMoveValues,
  type MoveKind,
  moveGroups,
  moveInfo,
  type StartValues,
} from "@/lib/money/moves";
import { formatMoney, TAKA } from "@/lib/purchases/money";
import { formatDay } from "@/lib/quotations/dates";
import { takaInWords } from "@/lib/quotations/totals";
import { cn } from "@/lib/utils";
import { Field, useLeaveWarning } from "./content-form-parts";
import { FormLayout, useFirstError } from "./form-layout";
import { AmountInput, DeleteRecord, FormSection } from "./purchase-parts";
import { area, input } from "./styles";

const MAX = 1_000_000_000;

/** The save action with the unsaved-changes warning. */
function useSave(
  save: (prev: DocSaveState, data: FormData) => Promise<DocSaveState>,
) {
  const [dirty, setDirty] = useState(false);
  const [state, action, pending] = useActionState<DocSaveState, FormData>(
    save,
    {},
  );
  useLeaveWarning(dirty && !pending);
  const [last, setLast] = useState(state);
  if (state !== last) {
    setLast(state);
    if (state.error) setDirty(true);
  }
  const submit = (payload: unknown) => {
    const data = new FormData();
    data.set("payload", JSON.stringify(payload));
    setDirty(false);
    startTransition(() => action(data));
  };
  return {
    dirty,
    touch: () => setDirty(true),
    errors: state.fieldErrors ?? {},
    state,
    pending,
    submit,
  };
}

const taka = (n: number) =>
  `${n < 0 ? "−" : ""}${formatMoney(Math.abs(n), TAKA)}`;

export function MoneyMoveForm({
  initial,
  children,
}: {
  initial: MoneyMoveValues;
  /** Below the sections, e.g. its history. */
  children?: ReactNode;
}) {
  const uid = useId();
  const id = (n: string) => `${uid}-${n}`;
  const [v, setV] = useState(initial);
  const { dirty, touch, errors, state, pending, submit } =
    useSave(saveMoneyMove);
  const form = useFirstError(state);
  const patch = (p: Partial<MoneyMoveValues>) => {
    setV((prev) => ({ ...prev, ...p }));
    touch();
  };
  const info = moveInfo[v.kind];
  const old = Boolean(v.start && v.date && v.date < v.start);
  const from = info.from
    ? v.accounts.find((a) => a.id === v.fromId)
    : undefined;
  const to = info.to ? v.accounts.find((a) => a.id === v.toId) : undefined;
  /** What's in the account once this is saved; unknown for an old date or an edit. */
  const after = (a: typeof from, change: number) =>
    a?.balance === undefined || old || !v.amount ? null : a.balance + change;
  const leaves = after(from, -v.amount - v.charge);
  const makes = after(to, v.amount);
  const account = (side: "from" | "to", label: string) => {
    const key = `${side}Id` as const;
    const balance = (side === "from" ? from : to)?.balance;
    return (
      <Field
        id={id(key)}
        label={label}
        error={errors[key]}
        hint={
          balance === undefined || old
            ? undefined
            : `${taka(balance)} in it now`
        }
      >
        <select
          id={id(key)}
          value={v[key] ?? ""}
          onChange={(e) => patch({ [key]: e.target.value || null })}
          aria-invalid={Boolean(errors[key])}
          className={input}
        >
          <option value="">{old ? "Not needed" : "Pick an account"}</option>
          {v.accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </Field>
    );
  };

  return (
    <form
      ref={form}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (pending) return;
        const { accounts: _a, start: _s, ...payload } = v;
        submit(payload);
      }}
    >
      <FormLayout
        label={info.label}
        figure={taka(v.amount)}
        note={v.amount ? takaInWords(v.amount) : null}
        rows={[
          info.from && { label: "From", value: from?.name ?? "Not picked" },
          info.to && { label: "To", value: to?.name ?? "Not picked" },
          { label: "Date", value: v.date ? formatDay(v.date) : "None" },
          v.kind === "TRANSFER" &&
            v.charge > 0 && { label: "Bank charge", value: taka(v.charge) },
          leaves !== null && {
            label: "Left there",
            value: taka(leaves),
            strong: true,
          },
          makes !== null && {
            label: info.from ? "Then in the other" : "Then in it",
            value: taka(makes),
            strong: leaves === null,
          },
        ]}
        extra={
          leaves !== null && leaves < 0 ? (
            <p>That&apos;s more than what should be in {from?.name}.</p>
          ) : null
        }
        save={{ label: v.id ? "Save changes" : "Record" }}
        state={state}
        pending={pending}
        dirty={dirty}
      >
        <FormSection title="What happened?">
          <fieldset className="space-y-4">
            <legend className="sr-only">Kind</legend>
            {moveGroups.map((g) => (
              <div key={g.title}>
                <p className="mb-2 text-[13px] font-medium text-muted-foreground">
                  {g.title}
                </p>
                <div
                  className={cn(
                    "grid gap-2 sm:grid-cols-2",
                    g.kinds.length > 2 && "2xl:grid-cols-3",
                  )}
                >
                  {g.kinds.map((k: MoveKind) => (
                    <label
                      key={k}
                      className={cn(
                        "flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 text-sm",
                        v.kind === k
                          ? "border-primary/50 bg-primary/[0.04]"
                          : "hover:bg-muted/40",
                      )}
                    >
                      <input
                        type="radio"
                        name={id("kind")}
                        checked={v.kind === k}
                        onChange={() => patch({ kind: k })}
                        className="mt-0.5 size-4 accent-primary"
                      />
                      <span>
                        <span className="block font-medium">
                          {moveInfo[k].label}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {moveInfo[k].hint}
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </fieldset>
        </FormSection>

        <FormSection title={info.label}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              id={id("amount")}
              label={
                v.kind === "TRANSFER" ? "Amount that arrived (৳)" : "Amount (৳)"
              }
              error={errors.amount}
            >
              <AmountInput
                id={id("amount")}
                decimals={0}
                max={MAX}
                value={v.amount}
                onChange={(amount) => patch({ amount })}
                aria-invalid={Boolean(errors.amount)}
                className="text-left text-base font-semibold"
              />
            </Field>
            <Field
              id={id("date")}
              label="Date"
              error={errors.date}
              hint={
                old && !info.onlyAfterStart
                  ? `Before the books start (${formatDay(v.start as string)}): it counts in your starting position and changes no account.`
                  : v.start && !info.onlyAfterStart && info.party?.required
                    ? `For something from before ${formatDay(v.start)}, use its old date.`
                    : undefined
              }
            >
              <input
                id={id("date")}
                type="date"
                value={v.date}
                onChange={(e) => patch({ date: e.target.value })}
                aria-invalid={Boolean(errors.date)}
                className={input}
              />
            </Field>
            {info.from
              ? account("from", v.kind === "TRANSFER" ? "From" : "Paid from")
              : null}
            {info.to
              ? account("to", v.kind === "TRANSFER" ? "To" : "Paid into")
              : null}
            {v.kind === "TRANSFER" ? (
              <Field
                id={id("charge")}
                label="Bank charge, if any (৳)"
                error={errors.charge}
                hint="Taken from the first account as well as the amount."
              >
                <AmountInput
                  id={id("charge")}
                  decimals={0}
                  max={10_000_000}
                  value={v.charge}
                  onChange={(charge) => patch({ charge })}
                  className="text-left"
                />
              </Field>
            ) : null}
            {info.party ? (
              <Field
                id={id("party")}
                label={
                  info.party.required
                    ? info.party.label
                    : `${info.party.label} (optional)`
                }
                error={errors.party}
                hint={
                  v.kind === "LOAN_OUT"
                    ? "Spell it as on the loan received, so the two are matched."
                    : undefined
                }
              >
                <input
                  id={id("party")}
                  value={v.party}
                  maxLength={120}
                  autoComplete="off"
                  placeholder={`e.g. ${info.party.example}`}
                  onChange={(e) => patch({ party: e.target.value })}
                  aria-invalid={Boolean(errors.party)}
                  className={input}
                />
              </Field>
            ) : null}
            <Field
              id={id("reference")}
              label="Reference (optional)"
              error={errors.reference}
            >
              <input
                id={id("reference")}
                value={v.reference}
                maxLength={80}
                autoComplete="off"
                placeholder="Cheque, challan or transaction number"
                onChange={(e) => patch({ reference: e.target.value })}
                className={input}
              />
            </Field>
            <div className="sm:col-span-2">
              <Field id={id("notes")} label="Notes" error={errors.notes}>
                <textarea
                  id={id("notes")}
                  rows={2}
                  maxLength={1000}
                  value={v.notes}
                  onChange={(e) => patch({ notes: e.target.value })}
                  className={area}
                />
              </Field>
            </div>
          </div>
        </FormSection>

        {children}
      </FormLayout>
    </form>
  );
}

export function DeleteMoneyMove({ id, label }: { id: string; label: string }) {
  return (
    <DeleteRecord title="Delete record" onDelete={() => deleteMoneyMove(id)}>
      Delete “{label}”? The account balances change back as if it never
      happened. This can&apos;t be undone.
    </DeleteRecord>
  );
}

export function StartForm({
  initial,
  children,
}: {
  initial: StartValues;
  /** Below the sections. */
  children?: ReactNode;
}) {
  const uid = useId();
  const id = (n: string) => `${uid}-${n}`;
  const [start, setStart] = useState(initial.start ?? initial.today);
  const [accounts, setAccounts] = useState(initial.accounts);
  const { dirty, touch, errors, state, pending, submit } =
    useSave(saveStartingBalances);
  const form = useFirstError(state);
  const total = accounts.reduce((n, a) => n + a.opening, 0);
  return (
    <form
      ref={form}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (pending) return;
        submit({
          start,
          balances: accounts.map((a) => ({ id: a.id, amount: a.opening })),
        });
      }}
    >
      <FormLayout
        label="In all accounts that morning"
        figure={taka(total)}
        rows={[
          { label: "Start day", value: start ? formatDay(start) : "None" },
          ...accounts.map((a) => ({ label: a.name, value: taka(a.opening) })),
        ]}
        save={{ label: "Save opening balances" }}
        state={state}
        pending={pending}
        dirty={dirty}
      >
        <FormSection title="The day the books start">
          <div className="grid gap-4 sm:grid-cols-[14rem_minmax(0,1fr)]">
            <Field id={id("start")} label="Start day" error={errors.start}>
              <input
                id={id("start")}
                type="date"
                value={start}
                max={initial.today}
                onChange={(e) => {
                  setStart(e.target.value);
                  touch();
                }}
                aria-invalid={Boolean(errors.start)}
                className={input}
              />
            </Field>
            <div className="space-y-1.5 text-sm text-muted-foreground">
              <p>
                Payments and expenses dated from this day on change the
                balances. Anything earlier is taken to be in the amounts below
                already.
              </p>
              <p>
                Today is the easiest. Pick an earlier day only if every payment
                and expense since then is recorded here.
              </p>
            </div>
          </div>
        </FormSection>
        <FormSection
          title="What was in each account that morning"
          description="From the bank statement, the wallet and the cash box. Use a minus for an overdraft."
        >
          <ul className="divide-y">
            {accounts.map((a) => (
              <li
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3 first:pt-0 last:pb-0"
              >
                <label htmlFor={id(a.id)} className="text-sm font-medium">
                  {a.name}
                  {a.isActive ? null : (
                    <span className="ml-2 text-xs font-normal text-muted-foreground">
                      Off
                    </span>
                  )}
                </label>
                <div className="w-44">
                  <AmountInput
                    id={id(a.id)}
                    decimals={0}
                    negative
                    max={MAX}
                    value={a.opening}
                    onChange={(opening) => {
                      setAccounts((list) =>
                        list.map((x) =>
                          x.id === a.id ? { ...x, opening } : x,
                        ),
                      );
                      touch();
                    }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </FormSection>
        {children}
      </FormLayout>
    </form>
  );
}
