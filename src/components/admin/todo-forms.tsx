// src/components/admin/todo-forms.tsx
// "Remind me later" on the to-do list and on document pages, taking a reminder off again,
// and sending the list by email.
"use client";

import { AlarmClock, Loader2, Mail } from "lucide-react";
import { startTransition, useActionState, useId, useState } from "react";
import {
  clearReminder,
  emailTodoNow,
  type ReminderState,
  remindLater,
} from "@/lib/admin/todo-actions";
import { formatDay } from "@/lib/quotations/dates";
import {
  lastReminderDay,
  laterChoices,
  type TodoGroupKey,
} from "@/lib/todo/todo";
import { cn } from "@/lib/utils";
import { Field } from "./content-form-parts";
import { btn, input, primary } from "./styles";

type Target = { kind: TodoGroupKey; id: string };

function LaterFields({
  kind,
  id,
  today,
  note,
  date,
  onDone,
  onCancel,
}: Target & {
  today: string;
  note: string | null;
  date?: string;
  onDone: () => void;
  onCancel?: () => void;
}) {
  const uid = useId();
  const [day, setDay] = useState(date ?? laterChoices(today)[1].day);
  const [state, action, pending] = useActionState<ReminderState, FormData>(
    async (prev, data) => {
      const next = await remindLater(prev, data);
      if (next.ok) startTransition(onDone);
      return next;
    },
    {},
  );
  const errors = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={id} />
      <fieldset className="flex flex-wrap gap-1.5">
        <legend className="sr-only">Quick choices</legend>
        {laterChoices(today).map((c) => (
          <button
            key={c.label}
            type="button"
            aria-pressed={day === c.day}
            onClick={() => setDay(c.day)}
            className={cn(
              "h-8 rounded-full border px-3 text-xs font-medium transition-colors",
              day === c.day
                ? "border-primary bg-primary/10 text-primary"
                : "bg-background hover:bg-muted",
            )}
          >
            {c.label}
          </button>
        ))}
      </fieldset>
      <Field id={`${uid}-date`} label="Remind me on" error={errors.date}>
        <input
          id={`${uid}-date`}
          name="date"
          type="date"
          required
          min={laterChoices(today)[0].day}
          max={lastReminderDay(today)}
          value={day}
          onChange={(e) => setDay(e.target.value)}
          aria-invalid={Boolean(errors.date)}
          className={input}
        />
      </Field>
      <Field id={`${uid}-note`} label="Note" error={errors.note}>
        <input
          id={`${uid}-note`}
          name="note"
          maxLength={300}
          defaultValue={note ?? ""}
          placeholder="e.g. Called, deciding after the meeting"
          aria-invalid={Boolean(errors.note)}
          className={input}
        />
      </Field>
      {state.error && !Object.keys(errors).length ? (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      ) : null}
      <div className="flex justify-end gap-2">
        {onCancel ? (
          <button type="button" onClick={onCancel} className={btn}>
            Cancel
          </button>
        ) : null}
        <button type="submit" disabled={pending} className={cn(primary, "h-9")}>
          {pending ? (
            <Loader2 className="size-4 animate-spin" aria-hidden="true" />
          ) : null}
          Set reminder
        </button>
      </div>
    </form>
  );
}

/** On a to-do line: a button that opens the date and note underneath the line. */
export function RemindLater({
  title,
  note,
  today,
  ...target
}: Target & { title: string; note: string | null; today: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={btn}
      >
        <AlarmClock className="size-4" aria-hidden="true" />
        Later
        <span className="sr-only">: {title}</span>
      </button>
      {open ? (
        <div className="basis-full rounded-xl border bg-muted/20 p-4 text-left sm:ml-auto sm:max-w-md">
          <LaterFields
            {...target}
            today={today}
            note={note}
            onDone={() => setOpen(false)}
            onCancel={() => setOpen(false)}
          />
        </div>
      ) : null}
    </>
  );
}

export function ClearReminder({
  title,
  label,
  ...target
}: Target & { title?: string; label: string }) {
  const [state, action, pending] = useActionState<ReminderState, FormData>(
    clearReminder,
    {},
  );
  return (
    <form action={action}>
      <input type="hidden" name="kind" value={target.kind} />
      <input type="hidden" name="id" value={target.id} />
      <button type="submit" disabled={pending} className={btn}>
        {pending ? (
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        ) : null}
        {label}
        {title ? <span className="sr-only">: {title}</span> : null}
      </button>
      {state.error ? (
        <p role="alert" className="mt-1 text-sm text-destructive">
          {state.error}
        </p>
      ) : null}
    </form>
  );
}

/** On a document's own page: the reminder that's set, or the fields to set one. */
export function ReminderBox({
  reminder,
  today,
  ...target
}: Target & {
  today: string;
  reminder: { on: string; note: string | null; by: string | null } | null;
}) {
  const [editing, setEditing] = useState(false);
  if (!reminder && !editing)
    return (
      <button type="button" onClick={() => setEditing(true)} className={btn}>
        <AlarmClock className="size-4" aria-hidden="true" />
        Remind me about this
      </button>
    );
  if (!reminder || editing)
    return (
      <LaterFields
        {...target}
        today={today}
        note={reminder?.note ?? null}
        date={reminder && reminder.on > today ? reminder.on : undefined}
        onDone={() => setEditing(false)}
        onCancel={() => setEditing(false)}
      />
    );
  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-amber-500/30 bg-amber-50/60 px-4 py-3 text-sm text-amber-900">
        <p className="font-semibold">
          {reminder.on === today ? "Today" : formatDay(reminder.on)}
        </p>
        {reminder.note ? <p className="mt-0.5">{reminder.note}</p> : null}
        {reminder.by ? (
          <p className="mt-0.5 text-xs opacity-75">Set by {reminder.by}</p>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => setEditing(true)} className={btn}>
          Change
        </button>
        <ClearReminder {...target} label="Remove" />
      </div>
    </div>
  );
}

export function EmailTodoButton() {
  const [state, action, pending] = useActionState<ReminderState, FormData>(
    emailTodoNow,
    {},
  );
  return (
    <form action={action} className="flex flex-wrap items-center gap-3">
      <button type="submit" disabled={pending} className={btn}>
        {pending ? (
          <Loader2 className="size-4 animate-spin" aria-hidden="true" />
        ) : (
          <Mail className="size-4" aria-hidden="true" />
        )}
        Email it now
      </button>
      {state.error ? (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      ) : state.ok ? (
        <output className="text-sm font-medium text-emerald-700">Sent.</output>
      ) : null}
    </form>
  );
}
