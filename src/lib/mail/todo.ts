// src/lib/mail/todo.ts
// The to-do list by email, to the addresses in Settings: every morning from the scheduled
// job (src/app/api/cron/reminders), or when an admin asks for it on the to-do page.
import "server-only";
import { collectTodo } from "@/lib/admin/todo";
import { prisma } from "@/lib/prisma";
import { dhakaToday, formatDay } from "@/lib/quotations/dates";
import { getSalesSettings, getSiteSettings } from "@/lib/settings";
import { plural, type Todo, todoGroups } from "@/lib/todo/todo";
import { type MailResult, mailConfigured, sendMail } from "./send";
import {
  absoluteUrl,
  button,
  heading,
  itemsTable,
  layout,
  paragraph,
  textLines,
} from "./templates";

/** Lines per group; the rest is a click away. */
const MAX_LINES = 10;

export type TodoMailResult = MailResult | { ok: true; skipped: string };

export async function emailTodo(): Promise<TodoMailResult> {
  if (!mailConfigured())
    return { ok: false, error: "Email sending isn't set up on the server." };
  const { reminderEmails: to } = await getSalesSettings();
  if (!to.length)
    return {
      ok: false,
      error: "Add who gets the morning list in Settings first.",
    };
  const [todo, settings] = await Promise.all([
    collectTodo(),
    getSiteSettings(),
  ]);
  if (!todo.count) return { ok: true, skipped: "nothing to do" };
  return sendMail({ to, ...todoMail(todo, settings) });
}

export function todoMail(
  todo: Todo,
  settings: Awaited<ReturnType<typeof getSiteSettings>>,
) {
  const link = absoluteUrl("/admin/todo");
  const groups = todoGroups.flatMap((g) => {
    const items = todo.groups.find((x) => x.key === g.key)?.items ?? [];
    return items.length ? [{ ...g, items }] : [];
  });
  const summary = groups
    .map((g) => `${g.items.length} ${g.items.length === 1 ? g.one : g.many}`)
    .join(", ");
  const more = (n: number) =>
    n > MAX_LINES ? `and ${n - MAX_LINES} more on the list` : null;
  return {
    subject: `To do, ${formatDay(todo.today)}: ${plural(todo.count, "thing")} waiting`,
    html: layout({
      preheader: summary,
      settings,
      forStaff: true,
      body: [
        heading(`To do today: ${plural(todo.count, "thing")}`),
        ...groups.flatMap((g) => [
          paragraph(`<strong>${g.title} (${g.items.length})</strong>`),
          itemsTable([
            ...g.items.slice(0, MAX_LINES).map((i) => ({
              name: i.title,
              detail: [i.reason.text, i.detail, i.note]
                .filter(Boolean)
                .join(" · "),
              amount: i.amount ?? undefined,
            })),
            ...(more(g.items.length)
              ? [{ name: more(g.items.length) as string }]
              : []),
          ]),
        ]),
        button("Open the to-do list", link),
      ].join(""),
    }),
    text: textLines([
      `To do today: ${summary}`,
      ...groups.flatMap((g) => [
        "",
        `${g.title} (${g.items.length})`,
        ...g.items
          .slice(0, MAX_LINES)
          .map((i) =>
            [`- ${i.title}`, i.reason.text, i.detail, i.amount, i.note]
              .filter(Boolean)
              .join(" · "),
          ),
        more(g.items.length),
      ]),
      "",
      link,
    ]),
  };
}

/**
 * The morning job. The day is marked before sending, so a second call the same day does
 * nothing, and unmarked if it couldn't be sent.
 */
export async function sendMorningTodo(): Promise<TodoMailResult> {
  const { reminderEmails } = await getSalesSettings();
  if (!reminderEmails.length) return { ok: true, skipped: "switched off" };
  if (!mailConfigured()) return { ok: false, error: "Email isn't set up." };
  const today = new Date(`${dhakaToday()}T00:00:00Z`);
  const claimed = await prisma.siteSettings.updateMany({
    where: {
      id: 1,
      OR: [{ remindersSentOn: null }, { remindersSentOn: { lt: today } }],
    },
    data: { remindersSentOn: today },
  });
  if (!claimed.count) return { ok: true, skipped: "already sent today" };
  const release = () =>
    prisma.siteSettings.updateMany({
      where: { id: 1, remindersSentOn: today },
      data: { remindersSentOn: null },
    });
  try {
    const result = await emailTodo();
    if (!result.ok) await release();
    return result;
  } catch (e) {
    await release();
    throw e;
  }
}
