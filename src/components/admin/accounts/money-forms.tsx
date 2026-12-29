// src/components/admin/accounts/money-forms.tsx
// Record a money movement (transfer, owner's money, loan, tax paid, equipment), and set the
// day the books start with what each account had in it.
"use client";

import type { ReactNode } from "react";
import { DeleteRecord } from "@/components/admin/shared/delete-record";
import { AmountInput } from "@/components/admin/shared/forms/amount-input";
import {
  AmountField,
  RadioCards,
} from "@/components/admin/shared/forms/choice-fields";
import {
  AreaField,
  SelectField,
  TextField,
} from "@/components/admin/shared/forms/fields";
import { FormSection } from "@/components/admin/shared/forms/form-section";
import {
  RecordForm,
  useRecordForm,
} from "@/components/admin/shared/forms/record-form";
import {
  deleteMoneyMove,
  saveMoneyMove,
  saveStartingBalances,
} from "@/lib/admin/accounts/money-actions";
import {
  type MoneyMoveValues,
  type MoveKind,
  moveGroups,
  moveInfo,
  type StartValues,
} from "@/lib/admin/accounts/moves";
import { formatDay } from "@/lib/dates";
import { formatMoney, TAKA } from "@/lib/purchases/money";
import { takaInWords } from "@/lib/quotations/totals";
import { cn } from "@/lib/utils";

const MAX = 1_000_000_000;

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
  const form = useRecordForm(initial, saveMoneyMove);
  const { id, v, patch } = form;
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
      <SelectField
        {...form.choice(key)}
        label={label}
        hint={
          balance === undefined || old
            ? undefined
            : `${taka(balance)} in it now`
        }
      >
        <option value="">{old ? "Not needed" : "Pick an account"}</option>
        {v.accounts.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name}
          </option>
        ))}
      </SelectField>
    );
  };

  return (
    <RecordForm
      form={form}
      onSubmit={() => {
        const { accounts: _a, start: _s, ...payload } = v;
        form.submit(payload);
      }}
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
    >
      <FormSection title="What happened?">
        <fieldset className="space-y-4">
          <legend className="sr-only">Kind</legend>
          {moveGroups.map((g) => (
            <div key={g.title}>
              <p className="mb-2 text-[13px] font-medium text-muted-foreground">
                {g.title}
              </p>
              <RadioCards<MoveKind>
                name={id("kind")}
                value={v.kind}
                options={g.kinds.map((k) => ({ value: k, ...moveInfo[k] }))}
                onPick={(kind) => patch({ kind })}
                className={cn(
                  "sm:grid-cols-2",
                  g.kinds.length > 2 && "2xl:grid-cols-3",
                )}
              />
            </div>
          ))}
        </fieldset>
      </FormSection>

      <FormSection title={info.label}>
        <div className="grid gap-4 sm:grid-cols-2">
          <AmountField
            {...form.amount("amount")}
            label={
              v.kind === "TRANSFER" ? "Amount that arrived (৳)" : "Amount (৳)"
            }
            decimals={0}
            max={MAX}
            main
          />
          <TextField
            {...form.bind("date")}
            label="Date"
            hint={
              old && !info.onlyAfterStart
                ? `Before the books start (${formatDay(v.start as string)}): it counts in your starting position and changes no account.`
                : v.start && !info.onlyAfterStart && info.party?.required
                  ? `For something from before ${formatDay(v.start)}, use its old date.`
                  : undefined
            }
            type="date"
          />
          {info.from
            ? account("from", v.kind === "TRANSFER" ? "From" : "Paid from")
            : null}
          {info.to
            ? account("to", v.kind === "TRANSFER" ? "To" : "Paid into")
            : null}
          {v.kind === "TRANSFER" ? (
            <AmountField
              {...form.amount("charge")}
              label="Bank charge, if any (৳)"
              hint="Taken from the first account as well as the amount."
              decimals={0}
              max={10_000_000}
            />
          ) : null}
          {info.party ? (
            <TextField
              {...form.bind("party")}
              label={
                info.party.required
                  ? info.party.label
                  : `${info.party.label} (optional)`
              }
              hint={
                v.kind === "LOAN_OUT"
                  ? "Spell it as on the loan received, so the two are matched."
                  : undefined
              }
              maxLength={120}
              placeholder={`e.g. ${info.party.example}`}
            />
          ) : null}
          <TextField
            {...form.bind("reference")}
            label="Reference (optional)"
            maxLength={80}
            placeholder="Cheque, challan or transaction number"
          />
          <AreaField
            {...form.bind("notes")}
            label="Notes"
            wide
            rows={2}
            maxLength={1000}
          />
        </div>
      </FormSection>

      {children}
    </RecordForm>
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
  const form = useRecordForm(
    { start: initial.start ?? initial.today, accounts: initial.accounts },
    saveStartingBalances,
  );
  const { id, v } = form;
  const total = v.accounts.reduce((n, a) => n + a.opening, 0);
  return (
    <RecordForm
      form={form}
      onSubmit={() =>
        form.submit({
          start: v.start,
          balances: v.accounts.map((a) => ({ id: a.id, amount: a.opening })),
        })
      }
      label="In all accounts that morning"
      figure={taka(total)}
      rows={[
        { label: "Start day", value: v.start ? formatDay(v.start) : "None" },
        ...v.accounts.map((a) => ({ label: a.name, value: taka(a.opening) })),
      ]}
      save={{ label: "Save opening balances" }}
    >
      <FormSection title="The day the books start">
        <div className="grid gap-4 sm:grid-cols-[14rem_minmax(0,1fr)]">
          <TextField
            {...form.bind("start")}
            label="Start day"
            type="date"
            max={initial.today}
          />
          <div className="space-y-1.5 text-sm text-muted-foreground">
            <p>
              Payments and expenses dated from this day on change the balances.
              Anything earlier is taken to be in the amounts below already.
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
          {v.accounts.map((a) => (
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
                  onChange={(opening) =>
                    form.set(
                      "accounts",
                      v.accounts.map((x) =>
                        x.id === a.id ? { ...x, opening } : x,
                      ),
                    )
                  }
                />
              </div>
            </li>
          ))}
        </ul>
      </FormSection>
      {children}
    </RecordForm>
  );
}
