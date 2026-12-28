// src/components/admin/todo-board.tsx
// The to-do page: what's waiting in one list, most pressing first, with the money in it on
// top and what's been put off beside it. The tabs only hide lines, so switching is instant;
// the choice is kept in the address for coming back to it.
"use client";

import { CheckCircle2, X } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { formatPrice } from "@/lib/catalog/format";
import { daysBetween } from "@/lib/invoices/terms";
import { formatDay } from "@/lib/quotations/dates";
import {
  byUrgency,
  type LaterItem,
  nextStep,
  plural,
  type Todo,
  type TodoGroupKey,
  type TodoItem,
  todoGroups,
} from "@/lib/todo/todo";
import { cn } from "@/lib/utils";
import {
  Figure,
  FigureAlert,
  FigureRow,
  figureCard,
  SplitCard,
} from "./figure-cards";
import {
  LineContact,
  LineGroup,
  LineStep,
  ListLine,
  lineAction,
} from "./list-line";
import { card } from "./styles";
import { ClearReminder, EmailTodoButton, RemindLater } from "./todo-forms";

const groupOf = Object.fromEntries(todoGroups.map((g) => [g.key, g])) as Record<
  TodoGroupKey,
  (typeof todoGroups)[number]
>;
const isLate = (i: TodoItem) => i.reason.tone === "red";

export function TodoBoard({
  todo,
  admin,
  children,
}: {
  todo: Todo;
  /** Totals are for admins; others see how many. */
  admin: boolean;
  /** Under "Coming up". */
  children?: ReactNode;
}) {
  const asked = useSearchParams().get("show");
  const current = todoGroups.find((g) => g.id === asked);
  const show = (id?: string) =>
    window.history.replaceState(
      null,
      "",
      id ? `?show=${id}` : window.location.pathname,
    );

  const all = todo.groups.flatMap((g) => g.items).sort(byUrgency);
  const shown = current ? all.filter((i) => i.kind === current.key) : all;
  const late = all.filter(isLate).length;
  const first = shown.filter(isLate);
  const next = shown.filter((i) => !isLate(i));
  const itemsOf = (key: TodoGroupKey) => all.filter((i) => i.kind === key);
  const tabs = todoGroups.filter((g) => itemsOf(g.key).length || g === current);

  return (
    <>
      <FigureRow>
        <SplitCard
          label="Waiting for you"
          count={all.length}
          what={
            all.length
              ? all.length === 1
                ? "thing to do"
                : "things to do"
              : "All done"
          }
          parts={[
            { n: late, text: "to do first", colour: "bg-[#f47230]" },
            { n: all.length - late, text: "can follow", colour: "bg-white/25" },
          ]}
        />
        {(["INVOICE", "QUOTATION", "BILL"] as const).map((key) => (
          <MoneyTile
            key={key}
            group={groupOf[key]}
            items={itemsOf(key)}
            admin={admin}
            pressed={current?.key === key}
            onClick={() =>
              show(current?.key === key ? undefined : groupOf[key].id)
            }
          />
        ))}
      </FigureRow>

      <div className="grid items-start gap-5 min-[87.5rem]:grid-cols-[minmax(0,1fr)_20rem]">
        <section
          aria-label="Waiting"
          className={cn(card, "@container min-w-0")}
        >
          {tabs.length ? (
            <div className="overflow-x-auto border-b border-border/60 p-3 [scrollbar-width:none]">
              <fieldset className="flex w-max gap-1">
                <legend className="sr-only">Show</legend>
                <Tab
                  label="All"
                  count={all.length}
                  pressed={!current}
                  onClick={() => show()}
                />
                {tabs.map((g) => (
                  <Tab
                    key={g.key}
                    label={g.tab}
                    count={itemsOf(g.key).length}
                    pressed={g === current}
                    onClick={() => show(g.id)}
                  />
                ))}
              </fieldset>
            </div>
          ) : null}
          {current && shown.length ? (
            <p className="px-5 pt-4 text-[13px] text-muted-foreground">
              {current.hint(todo.days)}
            </p>
          ) : null}
          <Lines title="Do first" items={first} today={todo.today} late />
          <Lines
            title={first.length ? "Then" : "Waiting"}
            items={next}
            today={todo.today}
          />
          {shown.length ? null : (
            <div className="grid justify-items-center px-5 py-16 text-center">
              <CheckCircle2
                className="size-9 text-emerald-600"
                strokeWidth={1.5}
                aria-hidden="true"
              />
              <p className="mt-3 font-heading text-base font-semibold">
                {current && all.length
                  ? `No ${current.many}`
                  : "Nothing is waiting"}
              </p>
              <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                {current && all.length
                  ? `${plural(all.length, "other thing")} still on the list.`
                  : "New leads, unanswered quotations and money due show up here by themselves."}
              </p>
            </div>
          )}
        </section>

        <div className="grid items-start gap-5 md:max-[87.5rem]:grid-cols-2">
          <ComingUp items={todo.later} today={todo.today} />
          {children}
        </div>
      </div>
    </>
  );
}

/* ------------------------------------------------------------ the top row */

const tileName: Partial<Record<TodoGroupKey, string>> = {
  INVOICE: "To collect",
  QUOTATION: "Quotations to chase",
  BILL: "To pay suppliers",
};

function MoneyTile({
  group,
  items,
  admin,
  pressed,
  onClick,
}: {
  group: (typeof todoGroups)[number];
  items: TodoItem[];
  admin: boolean;
  pressed: boolean;
  onClick: () => void;
}) {
  const taka = items.reduce((n, i) => n + (i.taka ?? 0), 0);
  const late = items.filter(isLate).length;
  const what = plural(items.length, group.noun.toLowerCase());
  return (
    <button
      type="button"
      aria-pressed={pressed}
      disabled={!items.length}
      onClick={onClick}
      className={figureCard(pressed)}
    >
      <Figure
        label={tileName[group.key] ?? group.title}
        value={admin ? formatPrice(taka) : items.length}
        empty={!items.length}
      >
        {items.length ? (
          <>
            {admin ? <span>{what}</span> : null}
            {late ? <FigureAlert>{late} to do first</FigureAlert> : null}
          </>
        ) : (
          "Nothing right now"
        )}
      </Figure>
    </button>
  );
}

function Tab({
  label,
  count,
  pressed,
  onClick,
}: {
  label: string;
  count: number;
  pressed: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium whitespace-nowrap text-muted-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-inset",
        pressed &&
          "bg-primary/[0.09] text-primary hover:bg-primary/[0.09] hover:text-primary",
      )}
    >
      {label}
      <span
        className={cn(
          "text-xs tabular-nums",
          pressed ? "text-primary/80" : "text-muted-foreground/80",
        )}
      >
        {count}
      </span>
    </button>
  );
}

/* --------------------------------------------------------------- the list */

function Lines({
  title,
  items,
  today,
  late,
}: {
  title: string;
  items: TodoItem[];
  today: string;
  late?: boolean;
}) {
  if (!items.length) return null;
  return (
    <LineGroup
      title={title}
      count={items.length}
      dot={late ? "bg-red-600" : "bg-amber-500"}
    >
      {items.map((i) => (
        <ListLine
          key={`${i.kind}${i.id}`}
          href={i.href}
          title={i.title}
          image={i.image}
          label={i.reason.text}
          tone={i.reason.tone}
          detail={[groupOf[i.kind].noun, i.detail].filter(Boolean).join(" · ")}
          note={i.note}
          amount={i.amount}
        >
          <LineStep {...nextStep(i)} title={i.title} />
          <LineContact phone={i.phone} message={i.message} title={i.title} />
          <RemindLater
            kind={i.kind}
            id={i.id}
            title={i.title}
            note={i.note}
            today={today}
            className={lineAction}
          />
        </ListLine>
      ))}
    </LineGroup>
  );
}

/* --------------------------------------------------------------- put off */

const month = (day: string) => formatDay(day).split(" ")[1];

function ComingUp({ items, today }: { items: LaterItem[]; today: string }) {
  return (
    <section aria-labelledby="coming-up" className={cn(card, "min-w-0")}>
      <header className="px-5 pt-4 pb-2">
        <h2 id="coming-up" className="font-heading text-base font-semibold">
          Coming up
        </h2>
        <p className="text-[13px] text-muted-foreground">
          {items.length
            ? "Put off, and back on the list on the day."
            : "Nothing put off. The clock on a line brings it back another day."}
        </p>
      </header>
      <ul className="px-2 pb-2">
        {items.map((l) => {
          const days = daysBetween(today, l.on);
          return (
            <li
              key={`${l.kind}${l.id}`}
              className="flex items-start gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-[#f9f7f7]"
            >
              <span className="grid w-11 shrink-0 overflow-hidden rounded-xl bg-[#f3eeed] text-center">
                <span className="sr-only">{formatDay(l.on)}</span>
                <span
                  aria-hidden="true"
                  className="bg-primary/85 py-0.5 text-[10px] leading-3.5 font-semibold tracking-wide text-primary-foreground uppercase"
                >
                  {month(l.on)}
                </span>
                <span
                  aria-hidden="true"
                  className="py-1 font-heading text-base leading-5 font-semibold tabular-nums"
                >
                  {Number(l.on.slice(8))}
                </span>
              </span>
              <div className="min-w-0 flex-1">
                <Link
                  href={l.href}
                  className="block truncate rounded text-sm font-semibold underline-offset-4 outline-none hover:text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {l.title}
                </Link>
                <p className="text-[13px] text-muted-foreground">
                  {groupOf[l.kind].noun} ·{" "}
                  {days === 1 ? "tomorrow" : `in ${plural(days, "day")}`}
                </p>
                {l.note ? <p className="mt-0.5 text-[13px]">{l.note}</p> : null}
              </div>
              <ClearReminder
                kind={l.kind}
                id={l.id}
                title={`${l.title}, ${formatDay(l.on)}`}
                label={
                  <>
                    <X className="size-3.5" aria-hidden="true" />
                    <span className="sr-only">Remove reminder</span>
                  </>
                }
                className="-mr-1 grid size-7 place-items-center rounded-lg text-muted-foreground outline-none transition-colors hover:bg-foreground/[0.07] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 disabled:opacity-60"
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function MorningEmailCard({
  emails,
  scheduled,
}: {
  emails: string[];
  scheduled: boolean;
}) {
  return (
    <section className={cn(card, "min-w-0 p-5")}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-heading text-base font-semibold">Morning email</h2>
        <Link
          href="/admin/settings#emails"
          className="rounded text-[13px] font-medium text-muted-foreground underline-offset-4 outline-none hover:text-primary hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          {emails.length ? "Change" : "Set up"}
        </Link>
      </div>
      {emails.length ? (
        <div className="mt-1 space-y-3 text-[13px] text-muted-foreground">
          <p>
            {scheduled
              ? "This list, between 8 and 9 every morning, to "
              : "Not running yet: the server needs a CRON_SECRET variable. After that, every morning to "}
            <span className="font-medium break-words text-foreground">
              {emails.join(", ")}
            </span>
            .
          </p>
          <EmailTodoButton />
        </div>
      ) : (
        <p className="mt-1 text-[13px] text-muted-foreground">
          Get this list by email every morning. Add an address in Settings.
        </p>
      )}
    </section>
  );
}
