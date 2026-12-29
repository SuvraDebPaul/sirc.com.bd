// src/components/admin/after-sales/repair-steps.tsx
// What happens next on a repair job: the form for the step it's at, and the buttons to undo
// the last step or delete the job (admins).
"use client";

import { Loader2, RotateCcw } from "lucide-react";
import Link from "next/link";
import {
  type ReactNode,
  startTransition,
  useActionState,
  useId,
  useState,
  useTransition,
} from "react";
import { BusyIcon } from "@/components/admin/shared/busy-icon";
import { useConfirm } from "@/components/admin/shared/confirm-dialog";
import { DeleteRecord } from "@/components/admin/shared/delete-record";
import {
  AreaField,
  ErrorText,
  SelectField,
  TextField,
} from "@/components/admin/shared/forms/fields";
import { useFirstError } from "@/components/admin/shared/forms/record-form";
import { Problem } from "@/components/admin/shared/problem";
import { btn, primary } from "@/components/admin/shared/styles";
import {
  checkRepair,
  deleteRepair,
  finishRepair,
  returnRepair,
  startRepair,
  stopRepair,
  undoRepairStep,
} from "@/lib/admin/after-sales/repair-actions";
import type { AdminActionState } from "@/lib/admin/shared/actions";
import type { DocSaveState } from "@/lib/admin/shared/document-input";
import { dhakaToday } from "@/lib/dates";
import { cn } from "@/lib/utils";

type Save = (prev: DocSaveState, data: FormData) => Promise<DocSaveState>;

/** A step's form: keeps what was typed when something is wrong with it. */
function StepForm({
  id,
  save,
  submit,
  children,
}: {
  id: string;
  save: Save;
  submit: string;
  children: (errors: Record<string, string>) => ReactNode;
}) {
  const [state, action, pending] = useActionState(save, {});
  const form = useFirstError(state);
  return (
    <form
      ref={form}
      noValidate
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
    >
      <input type="hidden" name="id" value={id} />
      {children(state.fieldErrors ?? {})}
      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border/60 pt-4">
        <Problem className="mr-auto">{state.error}</Problem>
        <button type="submit" disabled={pending} className={primary}>
          <BusyIcon busy={pending} />
          {submit}
        </button>
      </div>
    </form>
  );
}

/** Ways it can go on, one of which is picked. */
function Choices<T extends string>({
  name,
  legend,
  options,
  value,
  onChange,
  error,
}: {
  name: string;
  legend: string;
  options: { value: T; label: string; hint: string }[];
  value: T;
  onChange: (v: T) => void;
  error?: string;
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium">{legend}</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {options.map((o) => (
          <label
            key={o.value}
            className={cn(
              "flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-sm transition-colors hover:border-foreground/25 has-focus-visible:ring-4 has-focus-visible:ring-primary/10",
              value === o.value && "border-primary/50 bg-primary/[0.04]",
            )}
          >
            <input
              type="radio"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              className="mt-0.5 size-4 shrink-0 accent-primary outline-none"
            />
            <span>
              <span className="block font-medium">{o.label}</span>
              <span className="block text-[13px] text-muted-foreground">
                {o.hint}
              </span>
            </span>
          </label>
        ))}
      </div>
      <ErrorText className="mt-1.5">{error}</ErrorText>
    </fieldset>
  );
}

type Person = { id: string; name: string; designation: string | null };

export function CheckForm({
  id,
  staff,
  engineerId,
  findings,
  promisedOn,
  receivedOn,
}: {
  id: string;
  staff: Person[];
  /** Whoever is filling it in, until another is picked. */
  engineerId: string;
  findings: string;
  promisedOn: string;
  receivedOn: string;
}) {
  const uid = useId();
  const [next, setNext] = useState<"QUOTE" | "GO" | "FREE" | "NO">("QUOTE");
  return (
    <StepForm id={id} save={checkRepair} submit="Save the check">
      {(errors) => (
        <>
          <AreaField
            id={`${uid}-findings`}
            label="What did you find?"
            error={errors.findings}
            hint="Printed on the service report, and put on the quotation."
            name="findings"
            rows={4}
            maxLength={2000}
            defaultValue={findings}
          />
          <Choices
            name="next"
            legend="What happens next?"
            value={next}
            onChange={setNext}
            error={errors.next}
            options={[
              {
                value: "QUOTE",
                label: "Send a price",
                hint: "Make a quotation, repair when they say yes.",
              },
              {
                value: "GO",
                label: "They have already said yes",
                hint: "The price was agreed by phone or in person.",
              },
              {
                value: "FREE",
                label: "Repair free of charge",
                hint: "Still under warranty, or a favour.",
              },
              {
                value: "NO",
                label: "Can't be repaired",
                hint: "It goes back as it is.",
              },
            ]}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField
              id={`${uid}-engineer`}
              label="Who looks after it"
              name="engineerId"
              defaultValue={engineerId}
            >
              <option value="">Nobody chosen</option>
              {staff.map((p) => (
                <option key={p.id} value={p.id}>
                  {[p.name, p.designation].filter(Boolean).join(", ")}
                </option>
              ))}
            </SelectField>
            <TextField
              id={`${uid}-promised`}
              label="Promised for"
              error={errors.promisedOn}
              hint="Leave empty if you haven't promised a day."
              name="promisedOn"
              type="date"
              min={receivedOn}
              defaultValue={promisedOn}
            />
          </div>
        </>
      )}
    </StepForm>
  );
}

export function FinishForm({
  id,
  receivedOn,
  workDone,
  partsReplaced,
}: {
  id: string;
  receivedOn: string;
  workDone: string;
  partsReplaced: string;
}) {
  const uid = useId();
  const [outcome, setOutcome] = useState<"REPAIRED" | "NOT_REPAIRED">(
    "REPAIRED",
  );
  const repaired = outcome === "REPAIRED";
  return (
    <StepForm id={id} save={finishRepair} submit="Save the result">
      {(errors) => (
        <>
          <Choices
            name="outcome"
            legend="How did it end?"
            value={outcome}
            onChange={setOutcome}
            error={errors.outcome}
            options={[
              {
                value: "REPAIRED",
                label: "Repaired",
                hint: "It works, and can have a repair warranty.",
              },
              {
                value: "NOT_REPAIRED",
                label: "Couldn't be repaired",
                hint: "It goes back as it is, without a warranty.",
              },
            ]}
          />
          <AreaField
            id={`${uid}-work`}
            label={repaired ? "What was done?" : "Why not?"}
            error={errors.workDone}
            hint={
              repaired
                ? "Printed on the service report and the warranty certificate."
                : "Printed on the service report."
            }
            name="workDone"
            rows={4}
            maxLength={2000}
            defaultValue={workDone}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            {repaired ? (
              <AreaField
                id={`${uid}-parts`}
                label="Parts replaced"
                error={errors.partsReplaced}
                hint="Leave empty if there were none."
                name="partsReplaced"
                rows={3}
                maxLength={2000}
                defaultValue={partsReplaced}
              />
            ) : null}
            <TextField
              id={`${uid}-on`}
              label="Finished on"
              error={errors.finishedOn}
              name="finishedOn"
              type="date"
              min={receivedOn}
              max={dhakaToday()}
              defaultValue={dhakaToday()}
            />
          </div>
        </>
      )}
    </StepForm>
  );
}

export function ReturnForm({
  id,
  from,
  contact,
}: {
  id: string;
  /** The first day it can have gone back. */
  from: string;
  /** Suggested "taken by". */
  contact: string;
}) {
  const uid = useId();
  return (
    <StepForm id={id} save={returnRepair} submit="Mark returned">
      {(errors) => (
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            id={`${uid}-to`}
            label="Taken by"
            error={errors.returnedTo}
            hint="The person who signed, or the courier."
            name="returnedTo"
            maxLength={120}
            defaultValue={contact}
          />
          <TextField
            id={`${uid}-on`}
            label="Returned on"
            error={errors.returnedOn}
            name="returnedOn"
            type="date"
            min={from}
            max={dhakaToday()}
            defaultValue={dhakaToday()}
          />
        </div>
      )}
    </StepForm>
  );
}

/** One press, asked about first. */
function AskButton({
  run,
  label,
  title,
  message,
  confirmLabel,
  tone,
  icon,
  className = btn,
}: {
  run: () => Promise<AdminActionState>;
  label: string;
  title: string;
  message: string;
  confirmLabel: string;
  tone?: "danger";
  icon?: ReactNode;
  className?: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [confirm, confirmDialog] = useConfirm();
  return (
    <div>
      <button
        type="button"
        disabled={pending}
        onClick={async () => {
          if (await confirm({ title, message, confirmLabel, tone }))
            start(async () => setError((await run()).error ?? null));
        }}
        className={className}
      >
        {pending ? (
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        ) : (
          icon
        )}
        {label}
      </button>
      <Problem className="mt-2 max-w-sm">{error}</Problem>
      {confirmDialog}
    </div>
  );
}

/** Checked, and the customer has to agree to a price. */
export function PriceStep({
  id,
  quotation,
  together,
}: {
  id: string;
  quotation: { id: string; number: string; sent: boolean } | null;
  /** How many jobs of the same visit the new quotation covers. */
  together: number;
}) {
  return (
    <div className="flex flex-wrap items-start gap-2">
      <Link
        href={
          quotation
            ? `/admin/quotations/${quotation.id}`
            : `/admin/quotations/new?repair=${id}`
        }
        className={primary}
      >
        {quotation
          ? quotation.sent
            ? `Open ${quotation.number}`
            : `Send ${quotation.number}`
          : together > 1
            ? `Make one quotation for ${together} jobs`
            : "Make quotation"}
      </Link>
      <AskButton
        run={() => startRepair(id)}
        label="They said yes"
        title="Start the repair?"
        message="Use this when the customer agreed by phone or in person. The job moves on to the repair."
        confirmLabel="Start the repair"
        className={cn(btn, "h-10")}
      />
      <AskButton
        run={() => stopRepair(id)}
        label="They don't want it"
        title="No repair?"
        message="The equipment goes back as it is, without a repair."
        confirmLabel="No repair"
        className={cn(btn, "h-10")}
      />
    </div>
  );
}

export const UndoStep = ({ id, label }: { id: string; label: string }) => (
  <AskButton
    run={() => undoRepairStep(id)}
    label="Undo last step"
    title="Undo the last step?"
    message={`“${label}” is taken back. What was written stays, for you to correct and save again.`}
    confirmLabel="Undo it"
    icon={<RotateCcw className="size-4" aria-hidden="true" />}
  />
);

/** Before it's checked: the customer wants it back. */
export const StopRepair = ({ id }: { id: string }) => (
  <AskButton
    run={() => stopRepair(id)}
    label="No repair wanted"
    title="No repair?"
    message="The equipment goes back as it is, without a repair."
    confirmLabel="No repair"
  />
);

export const DeleteRepair = ({
  id,
  number,
}: {
  id: string;
  number: string;
}) => (
  <DeleteRecord title="Delete repair job" onDelete={() => deleteRepair(id)}>
    Delete <span className="font-mono font-semibold">{number}</span> for good,
    with its notes and history? Its quotation stays.
  </DeleteRecord>
);
