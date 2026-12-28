// src/components/admin/todo-forms.tsx
// "Remind me later" on the to-do list and on document pages, taking a reminder off again,
// and sending the list by email.
"use client";

import { AlarmClock, Loader2, Mail } from "lucide-react";
import { Popover } from "radix-ui";
import {
  type ReactNode,
  startTransition,
  useActionState,
  useId,
  useRef,
  useState,
} from "react";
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

const shortDay = (day: string) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(new Date(`${day}T00:00:00Z`));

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
  const form = useRef<HTMLFormElement>(null);
  const choices = laterChoices(today);
  const [state, action, pending] = useActionState<ReminderState, FormData>(
    async (prev, data) => {
      const next = await remindLater(prev, data);
      if (next.ok) startTransition(onDone);
      return next;
    },
    {},
  );
  /** With a quick choice's day, or the one in the date field. */
  const send = (day?: string) => {
    if (!form.current) return;
    const data = new FormData(form.current);
    if (day) data.set("date", day);
    startTransition(() => action(data));
  };
  const errors = state.fieldErrors ?? {};
  return (
    <form
      ref={form}
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
      className="space-y-4"
    >
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={id} />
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
      <fieldset disabled={pending} className="grid grid-cols-2 gap-2">
        <legend className="mb-1.5 text-sm font-medium">Bring it back</legend>
        {choices.map((c) => (
          <button
            key={c.label}
            type="button"
            onClick={() => send(c.day)}
            className="rounded-xl border bg-background px-3 py-2 text-left outline-none transition-colors hover:border-primary/40 hover:bg-primary/[0.05] focus-visible:ring-4 focus-visible:ring-primary/15 disabled:opacity-60"
          >
            <span className="block text-sm font-medium">{c.label}</span>
            <span className="block text-xs text-muted-foreground">
              {shortDay(c.day)}
            </span>
          </button>
        ))}
      </fieldset>
      <Field
        id={`${uid}-date`}
        label="Or on a day you pick"
        error={errors.date}
      >
        <div className="flex gap-2">
          <input
            id={`${uid}-date`}
            name="date"
            type="date"
            required
            min={choices[0].day}
            max={lastReminderDay(today)}
            defaultValue={date}
            aria-invalid={Boolean(errors.date)}
            className={cn(input, "min-w-0")}
          />
          <button
            type="submit"
            disabled={pending}
            className={cn(primary, "shrink-0 px-4")}
          >
            {pending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : null}
            Set
          </button>
        </div>
      </Field>
      {state.error && !Object.keys(errors).length ? (
        <p role="alert" className="text-sm text-destructive">
          {state.error}
        </p>
      ) : null}
      {onCancel ? (
        <button type="button" onClick={onCancel} className={btn}>
          Cancel
        </button>
      ) : null}
    </form>
  );
}

/** On a to-do line: a small window with the quick choices, a date and a note. */
export function RemindLater({
  title,
  note,
  today,
  className,
  ...target
}: Target & {
  title: string;
  note: string | null;
  today: string;
  className: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        className={className}
        aria-label={`Later: ${title}`}
        title="Remind me later"
      >
        <AlarmClock className="size-4" aria-hidden="true" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={8}
          collisionPadding={12}
          aria-label={`Remind me later about ${title}`}
          className="z-50 max-h-(--radix-popover-content-available-height) w-80 max-w-[calc(100vw-1.5rem)] overflow-y-auto rounded-2xl border bg-background p-4 shadow-xl outline-none data-open:animate-in data-open:fade-in-0 data-open:slide-in-from-top-1"
        >
          <p className="font-heading font-semibold">Remind me later</p>
          <p className="mb-4 truncate text-[13px] text-muted-foreground">
            {title}
          </p>
          <LaterFields
            {...target}
            today={today}
            note={note}
            onDone={() => setOpen(false)}
          />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function ClearReminder({
  title,
  label,
  className = btn,
  ...target
}: Target & { title?: string; label: ReactNode; className?: string }) {
  const [state, action, pending] = useActionState<ReminderState, FormData>(
    clearReminder,
    {},
  );
  return (
    <form action={action}>
      <input type="hidden" name="kind" value={target.kind} />
      <input type="hidden" name="id" value={target.id} />
      <button type="submit" disabled={pending} className={className}>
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
