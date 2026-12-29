// tests/helpers.ts
// What every test uses: comparing, filling in forms, and the pieces of a sale.
import { who } from "@/lib/auth/session";
import { addDays, dhakaToday } from "@/lib/dates";
import { prisma } from "@/lib/prisma";

export const today = dhakaToday();
export const daysAgo = (n: number) => addDays(today, -n);

let passed = 0;
let failed = 0;

const show = (value: unknown) => JSON.stringify(value)?.slice(0, 500);

/** Passes when `pass` is true; `more` is shown when it isn't. */
export function check(what: string, pass: unknown, more?: unknown) {
  if (pass) {
    passed++;
    return;
  }
  failed++;
  console.log(`  ✗ ${what}`, more === undefined ? "" : show(more));
}

/** Passes when both are the same, inside too. */
export function is(what: string, got: unknown, want: unknown = true) {
  const same = JSON.stringify(got) === JSON.stringify(want);
  check(what, same);
  if (!same) console.log(`      got  ${show(got)}\n      want ${show(want)}`);
}

type Values = Record<string, string | string[] | null | undefined>;

/** A form as the browser sends it. A list becomes one field per value. */
export function form(values: Values) {
  const data = new FormData();
  for (const [key, value] of Object.entries(values))
    for (const one of Array.isArray(value) ? value : [value])
      if (one !== undefined) data.append(key, one ?? "");
  return data;
}

/** The record forms send everything as one text. */
export const payload = (values: unknown) =>
  form({ payload: JSON.stringify(values) });

export type Outcome = {
  /** The page it went to after saving. */
  to?: string;
  /** The record on that page. */
  id: string;
  error?: string;
  fieldErrors?: Record<string, string>;
  [key: string]: unknown;
};

/** Runs a save. Going to a page counts as saved. */
export async function save(action: Promise<unknown>): Promise<Outcome> {
  try {
    return { id: "", ...((await action) as object) };
  } catch (error) {
    const to = /^REDIRECT (.*)/.exec((error as Error).message)?.[1];
    if (!to) return { id: "", error: (error as Error).message };
    return { to, id: /[0-9a-f-]{36}/.exec(to)?.[0] ?? "" };
  }
}

/** Runs one test file as the first admin, then says how it went. */
export async function test(work: () => Promise<void>) {
  try {
    const admin = await prisma.staff.findFirstOrThrow({
      where: { role: "ADMIN" },
      orderBy: { createdAt: "asc" },
    });
    Object.assign(who, { id: admin.id, name: admin.name, role: "ADMIN" });
    await work();
  } catch (error) {
    failed++;
    console.log("  ✗ stopped:", (error as Error).stack?.slice(0, 1200));
  }
  console.log(`  ${passed} passed${failed ? `, ${failed} FAILED` : ""}`);
  process.exit(failed ? 1 : 0);
}

/** What an action answers, or the words it stopped with ("REDIRECT …", "NOT ADMIN"). */
export const said = async (action: Promise<unknown>): Promise<unknown> => {
  try {
    return await action;
  } catch (error) {
    return (error as Error).message;
  }
};
