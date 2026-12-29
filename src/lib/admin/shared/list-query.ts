// src/lib/admin/shared/list-query.ts
// What the back office's lists read the same way: the page number, the search words, and the
// reminders set on the lines.
import "server-only";
import type { TodoKind } from "@db/enums";
import { normalisePhone } from "@/lib/forms/phone";
import { prisma } from "@/lib/prisma";

/** "?page=3" as a page that can exist: 1 to 1,000. */
export const pageNumber = (page: string | undefined) =>
  Math.max(1, Math.min(1000, Number.parseInt(page ?? "1", 10) || 1));

const like = (text: string) =>
  ({ contains: text, mode: "insensitive" }) as const;

/** What was typed in the search box, and where a document of ours can have it. */
export function searchTerm(q: string | undefined) {
  const term = q?.trim().slice(0, 100);
  if (!term) return null;
  return {
    term,
    like: like(term),
    /** On a record with a customer's name, company and phone. */
    who: [
      { name: like(term) },
      { company: like(term) },
      {
        phone: normalisePhone(term) ?? {
          contains: term.replace(/\D/g, "") || term,
        },
      },
    ],
  };
}

/** "Remind me later" on these records, by id. */
export async function remindersFor(kind: TodoKind, rows: { id: string }[]) {
  if (!rows.length) return new Map<string, never>();
  const saved = await prisma.reminder.findMany({
    where: { kind, subjectId: { in: rows.map((r) => r.id) } },
    select: { subjectId: true, remindAt: true, note: true },
  });
  return new Map(saved.map((r) => [r.subjectId, r]));
}
