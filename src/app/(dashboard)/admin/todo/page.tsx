// src/app/(dashboard)/admin/todo/page.tsx
// To do: everything waiting for someone, with a call and a WhatsApp message ready, and what
// has been put off until later.
import {
  AlarmClock,
  Boxes,
  CheckCircle2,
  Contact,
  FileSignature,
  FileText,
  HandCoins,
  type LucideIcon,
  MessageCircle,
  Phone,
  ReceiptText,
  ShoppingBag,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { btn } from "@/components/admin/styles";
import {
  ClearReminder,
  EmailTodoButton,
  RemindLater,
} from "@/components/admin/todo-forms";
import { PageHeader, Panel, Pill } from "@/components/admin/ui";
import { whatsappTo } from "@/lib/admin/format";
import { getTodo } from "@/lib/admin/todo";
import { requireStaff } from "@/lib/auth/session";
import { formatDay } from "@/lib/quotations/dates";
import { getSalesSettings } from "@/lib/settings";
import {
  plural,
  type TodoGroupKey,
  type TodoItem,
  todoGroups,
} from "@/lib/todo/todo";

export const metadata: Metadata = { title: "To do" };

const icons: Record<TodoGroupKey, LucideIcon> = {
  CUSTOMER: Contact,
  ORDER: ShoppingBag,
  LEAD: FileText,
  QUOTATION: FileSignature,
  INVOICE: ReceiptText,
  BILL: HandCoins,
  STOCK: Boxes,
};

export default function TodoPage() {
  // The session is read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <TodoView />
    </Suspense>
  );
}

async function TodoView() {
  const [staff, todo] = await Promise.all([requireStaff(), getTodo()]);
  const groups = todoGroups.flatMap((g) => {
    const items = todo.groups.find((x) => x.key === g.key)?.items ?? [];
    return items.length ? [{ ...g, items }] : [];
  });

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        section="/admin/todo"
        title="To do"
        description={
          todo.count
            ? `${plural(todo.count, "thing")} waiting on ${formatDay(todo.today)}. A line leaves the list by itself once it's dealt with.`
            : formatDay(todo.today)
        }
      />

      {groups.length > 1 ? (
        <nav aria-label="Jump to" className="mb-6">
          <ul className="flex flex-wrap gap-2">
            {groups.map((g) => (
              <li key={g.key}>
                <a
                  href={`#${g.id}`}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full border bg-background px-3 text-sm font-medium shadow-xs hover:bg-muted/60"
                >
                  {g.title}
                  <span className="text-xs text-muted-foreground tabular-nums">
                    {g.items.length}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}

      <div className="space-y-6">
        {groups.map((g) => (
          <Panel
            key={g.key}
            id={g.id}
            title={`${g.title} (${g.items.length})`}
            description={g.hint(todo.days)}
            icon={icons[g.key]}
            bodyClassName="p-0"
          >
            <ul className="divide-y">
              {g.items.map((i) => (
                <TodoLine key={i.id} item={i} today={todo.today} />
              ))}
            </ul>
          </Panel>
        ))}
        {todo.count ? null : (
          <Panel bodyClassName="py-14 text-center">
            <CheckCircle2
              className="mx-auto size-8 text-emerald-600"
              aria-hidden="true"
            />
            <p className="mt-3 font-medium">Nothing is waiting</p>
            <p className="mt-1 text-sm text-muted-foreground">
              New leads, unanswered quotations and money due show up here by
              themselves.
            </p>
          </Panel>
        )}

        {todo.later.length ? (
          <Panel
            id="later"
            title={`Later (${todo.later.length})`}
            description="Put off until the day shown, then back on the list."
            icon={AlarmClock}
            bodyClassName="p-0"
          >
            <ul className="divide-y">
              {todo.later.map((l) => (
                <li
                  key={`${l.kind}${l.id}`}
                  className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3"
                >
                  <div className="min-w-0 flex-1 basis-60">
                    <Link
                      href={l.href}
                      className="font-medium hover:text-primary hover:underline"
                    >
                      {l.title}
                    </Link>
                    {l.detail ? (
                      <p className="text-xs text-muted-foreground">
                        {l.detail}
                      </p>
                    ) : null}
                    {l.note ? <p className="mt-1 text-sm">{l.note}</p> : null}
                  </div>
                  <p className="text-sm font-medium tabular-nums">
                    {formatDay(l.on)}
                  </p>
                  <ClearReminder
                    kind={l.kind}
                    id={l.id}
                    title={l.title}
                    label="Remove reminder"
                  />
                </li>
              ))}
            </ul>
          </Panel>
        ) : null}

        {staff.role === "ADMIN" ? <MorningEmail /> : null}
      </div>
    </div>
  );
}

function TodoLine({ item: i, today }: { item: TodoItem; today: string }) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4">
      <div className="min-w-0 flex-1 basis-64">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <Link
            href={i.href}
            className="font-medium hover:text-primary hover:underline"
          >
            {i.title}
          </Link>
          <Pill tone={i.reason.tone}>{i.reason.text}</Pill>
        </div>
        {i.detail ? (
          <p className="mt-0.5 text-xs text-muted-foreground">{i.detail}</p>
        ) : null}
        {i.note ? (
          <p className="mt-1 text-sm whitespace-pre-wrap">{i.note}</p>
        ) : null}
      </div>
      {i.amount ? (
        <p className="text-sm font-semibold tabular-nums">{i.amount}</p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        {i.phone ? (
          <a href={`tel:${i.phone}`} className={btn}>
            <Phone className="size-4" aria-hidden="true" />
            Call
            <span className="sr-only"> {i.title}</span>
          </a>
        ) : null}
        {i.phone && i.message ? (
          <a
            href={whatsappTo(i.phone, i.message)}
            target="_blank"
            rel="noopener noreferrer"
            className={btn}
          >
            <MessageCircle className="size-4" aria-hidden="true" />
            WhatsApp
            <span className="sr-only"> {i.title}</span>
          </a>
        ) : null}
      </div>
      <RemindLater
        kind={i.kind}
        id={i.id}
        title={i.title}
        note={i.note}
        today={today}
      />
    </li>
  );
}

/** Admins only: who gets the list by email, and whether the schedule is running. */
async function MorningEmail() {
  const { reminderEmails } = await getSalesSettings();
  const settings = (
    <Link
      href="/admin/settings#sales"
      className="font-medium text-primary hover:underline"
    >
      Settings
    </Link>
  );
  return (
    <Panel title="Morning email">
      <div className="space-y-3 text-sm">
        {reminderEmails.length ? (
          <>
            <p>
              {process.env.CRON_SECRET ? (
                <>This list goes out between 8 and 9 every morning to </>
              ) : (
                <>
                  The schedule isn&apos;t running yet: the server needs a
                  CRON_SECRET variable. Once it has one, this list goes to{" "}
                </>
              )}
              <span className="font-medium">{reminderEmails.join(", ")}</span>.
              Change it in {settings}.
            </p>
            <EmailTodoButton />
          </>
        ) : (
          <p className="text-muted-foreground">
            Get this list by email every morning: add an address under
            Quotations &amp; alerts in {settings}.
          </p>
        )}
      </div>
    </Panel>
  );
}
