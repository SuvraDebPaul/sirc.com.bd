// tests/browser/answered.test.ts
// Saves that get no answer: the form is told what's wrong, and stays open. Going to another
// page after a save still works.
import { redirect } from "next/navigation";
import { answered, whatWentWrong } from "@/lib/forms/answered";
import { check, is, test } from "../helpers";

const failing = (e: unknown) =>
  answered(async (_: string): Promise<{ ok?: boolean; error?: string }> => {
    throw e;
  });

test(async () => {
  is(
    "an answer is passed on as it is",
    await answered(async (a: number, b: number) => ({ ok: a + b === 3 }))(1, 2),
    { ok: true },
  );

  const offline = await failing(new TypeError("Failed to fetch"))("x");
  check("no internet", offline.error?.includes("can't be reached"), offline);
  check(
    "says the text is safe",
    offline.error?.includes("still here"),
    offline,
  );

  const broken = await failing(
    Object.assign(new Error("Hidden"), { digest: "12345" }),
  )("x");
  check(
    "a fault on the server, with its code and nothing else about it",
    broken.error?.includes("(code 12345)") && !broken.error.includes("Hidden"),
    broken,
  );

  const old = await failing(
    Object.assign(new Error("Hidden"), { name: "UnrecognizedActionError" }),
  )("x");
  check("published again meanwhile", old.error?.includes("reload"), old);

  is(
    "our own message stays as it is",
    whatWentWrong(new Error("photo.png is over 10 MB.")),
    "photo.png is over 10 MB.",
  );
  is(
    "among several steps, no internet reads the same",
    whatWentWrong(new TypeError("Failed to fetch")),
    offline.error,
  );

  let went: unknown;
  await answered(async () => redirect("/admin/posts"))().catch((e) => {
    went = e;
  });
  check(
    "going to another page isn't a fault",
    String(went).includes("REDIRECT /admin/posts"),
    went,
  );
});
