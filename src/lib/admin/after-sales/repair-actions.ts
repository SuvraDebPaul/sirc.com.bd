// src/lib/admin/after-sales/repair-actions.ts
// Repair jobs: taking equipment in, then one action per step (checked, go-ahead, repaired,
// given back) and one to undo the last step. The price itself is an ordinary quotation. Each
// step only happens from the step before it, so two people can't both do it. Staff do all of
// this; only admins delete.
"use server";

import { randomUUID } from "node:crypto";
import type { RepairOutcome, RepairStatus } from "@db/client";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { AdminActionState } from "@/lib/admin/shared/actions";
import { logActivity } from "@/lib/admin/shared/activity-log";
import {
  activeSigner,
  type DocSaveState,
  dayField,
} from "@/lib/admin/shared/document-input";
import { nextDocumentNumber, withNumber } from "@/lib/admin/shared/numbering";
import { inTurn, refuse, refuseField } from "@/lib/admin/shared/turns";
import type { Db } from "@/lib/admin/stock/stock-levels";
import { requireAdmin, requireStaff } from "@/lib/auth/session";
import { linkCustomer } from "@/lib/customers";
import { dayDate, dayOf, dhakaToday, formatDay } from "@/lib/dates";
import { idSchema, optionalText, phoneField } from "@/lib/forms/fields";
import { TO_FIX } from "@/lib/forms/to-fix";
import {
  DECLINED_REASON,
  MAX_REPAIR_ITEMS,
  repairStage,
  STOPPED_REASON,
} from "@/lib/repairs/repairs";
import { MAX_SERIAL, serialKey } from "@/lib/stock/stock";
import { declinedResult } from "./repairs";

const date = (d: string) => dayDate(d);
const long = optionalText(2000);

/* ------------------------------------------------- taking it in, editing */

const itemSchema = z.object({
  productName: z.string().trim().min(2, "Enter what it is").max(200),
  brand: optionalText(80),
  model: optionalText(120),
  serial: optionalText(MAX_SERIAL),
  problem: z.string().trim().min(2, "Write what the customer says").max(2000),
  accessories: long,
  condition: optionalText(1000),
});

const saveSchema = z.object({
  id: z.string().uuid().nullable(),
  customerId: z.string().uuid().nullable(),
  name: z.string().trim().min(2, "Enter the customer's name").max(120),
  company: optionalText(160),
  phone: phoneField,
  address: optionalText(600),
  receivedOn: dayField("Pick the day it came in"),
  broughtBy: optionalText(120),
  promisedOn: z.union([z.literal(""), dayField("Pick a day, or leave empty")]),
  items: z.array(itemSchema).min(1, "Add the equipment").max(MAX_REPAIR_ITEMS),
  findings: long.nullable(),
  workDone: long.nullable(),
  partsReplaced: long.nullable(),
});

/** New jobs, one per piece of equipment, or a correction on one. */
export async function saveRepair(
  _prev: DocSaveState,
  formData: FormData,
): Promise<DocSaveState> {
  const staff = await requireStaff();
  let raw: unknown;
  try {
    raw = JSON.parse(String(formData.get("payload") ?? ""));
  } catch {
    return { error: "The form couldn't be read. Reload and try again." };
  }
  const parsed = saveSchema.safeParse(raw);
  const errors: Record<string, string> = {};
  if (!parsed.success) {
    // "items.0.problem": the form has a block for each piece
    for (const issue of parsed.error.issues)
      errors[issue.path.join(".")] ??= issue.message;
    return { error: TO_FIX, fieldErrors: errors };
  }
  const v = parsed.data;
  if (v.receivedOn > dhakaToday()) errors.receivedOn = "Can't be after today";
  if (v.promisedOn && v.promisedOn < v.receivedOn)
    errors.promisedOn = "Can't be before the day it came in";
  const seen = new Set<string>();
  v.items.forEach((item, i) => {
    if (!item.serial) return;
    const key = `${item.brand ?? ""} ${serialKey(item.serial)}`.toLowerCase();
    if (seen.has(key))
      errors[`items.${i}.serial`] = "This one is on the receipt already";
    seen.add(key);
  });
  if (Object.keys(errors).length) return { error: TO_FIX, fieldErrors: errors };

  const customerId = await linkCustomer(
    { phone: v.phone, name: v.name, company: v.company, address: v.address },
    v.customerId,
  );
  /** The same for everything from one visit. */
  const shared = {
    customerId,
    name: v.name,
    company: v.company ?? null,
    phone: v.phone,
    address: v.address ?? null,
    receivedOn: date(v.receivedOn),
    broughtBy: v.broughtBy ?? null,
  };
  const equipment = (item: (typeof v.items)[number]) => ({
    productName: item.productName,
    brand: item.brand ?? null,
    model: item.model ?? null,
    serial: item.serial ?? null,
    problem: item.problem,
    accessories: item.accessories ?? null,
    condition: item.condition ?? null,
    promisedOn: v.promisedOn ? date(v.promisedOn) : null,
  });

  if (v.id) {
    const id = v.id;
    const done = await inTurn(async (tx) => {
      const r = await holdJob(tx, id);
      const visit = await tx.repairJob.findMany({
        where: { visitId: r.visitId },
        select: {
          finishedOn: true,
          quotation: { select: { number: true, customerId: true } },
        },
      });
      const other = visit.find(
        (j) => j.quotation?.customerId && j.quotation.customerId !== customerId,
      );
      if (other)
        refuseField(
          "phone",
          `Quotation ${other.quotation?.number} for this repair is in another customer's name`,
        );
      if (visit.some((j) => j.finishedOn && dayOf(j.finishedOn) < v.receivedOn))
        refuseField("receivedOn", "It was finished before that day");
      if (r.status !== "RECEIVED" && !v.findings)
        refuseField("findings", "Write what was found");
      if (r.outcome && r.workDone && !v.workDone)
        refuseField("workDone", "Write what was done");
      await tx.repairJob.updateMany({
        where: { visitId: r.visitId },
        data: shared,
      });
      await tx.repairJob.update({
        where: { id },
        data: {
          ...equipment(v.items[0]),
          ...(r.status !== "RECEIVED" ? { findings: v.findings ?? null } : {}),
          ...(r.outcome ? { workDone: v.workDone ?? null } : {}),
          ...(r.outcome === "REPAIRED"
            ? { partsReplaced: v.partsReplaced ?? null }
            : {}),
        },
      });
      return {};
    });
    if ("refused" in done) return done.refused;
    await logActivity("REPAIR", id, staff.id, "edited", "Changed the details");
    redirect(`/admin/repairs/${id}?saved=1`);
  }

  const visitId = randomUUID();
  const made = await withNumber("repairJob", () =>
    inTurn(async (tx) => {
      // The same piece can't be here twice
      for (const [i, item] of v.items.entries()) {
        if (!item.serial) continue;
        const here = await tx.repairJob.findFirst({
          where: {
            status: { not: "RETURNED" },
            serial: { equals: item.serial, mode: "insensitive" },
            ...(item.brand
              ? {
                  OR: [
                    { brand: null },
                    { brand: { equals: item.brand, mode: "insensitive" } },
                  ],
                }
              : {}),
          },
          select: { number: true },
        });
        if (here)
          refuseField(
            `items.${i}.serial`,
            `Already here, as job ${here.number}`,
          );
      }
      const jobs: { id: string; number: string }[] = [];
      for (const item of v.items)
        jobs.push(
          await tx.repairJob.create({
            select: { id: true, number: true },
            data: {
              ...shared,
              ...equipment(item),
              visitId,
              number: await nextDocumentNumber("repairJob", tx),
              createdById: staff.id,
            },
          }),
        );
      await tx.activity.createMany({
        data: jobs.map((j) => ({
          subjectType: "REPAIR" as const,
          subjectId: j.id,
          staffId: staff.id,
          action: "created",
          detail: `Received ${formatDay(v.receivedOn)}${v.broughtBy ? `, brought by ${v.broughtBy}` : ""}`,
        })),
      });
      return { jobs };
    }),
  );
  if ("refused" in made) return made.refused;
  const [first, ...rest] = made.jobs;
  await logActivity(
    "CUSTOMER",
    customerId,
    staff.id,
    "repair",
    `Equipment in for repair: ${first.number}${rest.length ? ` to ${rest[rest.length - 1].number}` : ""}`,
  );
  redirect(`/admin/repairs/${first.id}?saved=${made.jobs.length}`);
}

/* ------------------------------------------------------- step by step */

/** Waits for its turn with this job, then reads it. */
async function holdJob(tx: Db, id: string) {
  await tx.$queryRaw`SELECT id FROM repair_jobs WHERE id = ${id} FOR UPDATE`;
  const r = await tx.repairJob.findUnique({
    where: { id },
    include: {
      quotation: { select: { number: true, status: true } },
      deliveryItem: {
        select: { delivery: { select: { number: true, status: true } } },
      },
      certificates: { where: { voidedAt: null }, select: { number: true } },
    },
  });
  if (!r) refuse("This repair job no longer exists.");
  return {
    ...r,
    stage: repairStage(r),
    challan: r.deliveryItem?.delivery ?? null,
  };
}

type Job = Awaited<ReturnType<typeof holdJob>>;

const MOVED =
  "Someone has just moved this job on. Reload the page to see where it stands.";

/** One step: checks the job is where the step starts, saves it and logs it. */
async function step(
  id: string,
  staffId: string,
  run: (job: Job, tx: Db) => Promise<{ detail: string; action?: string }>,
): Promise<DocSaveState> {
  const done = await inTurn(async (tx) => {
    const { detail, action = "status" } = await run(await holdJob(tx, id), tx);
    await tx.activity.create({
      data: { subjectType: "REPAIR", subjectId: id, staffId, action, detail },
    });
    return {};
  });
  if ("refused" in done) return done.refused;
  refresh();
  return { ok: true };
}

/** A step's fields, or what's wrong with them. */
function read<S extends z.ZodTypeAny>(formData: FormData, schema: S) {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (parsed.success) return { v: parsed.data as z.infer<S> };
  const fieldErrors: Record<string, string> = {};
  for (const issue of parsed.error.issues)
    fieldErrors[String(issue.path[0])] ??= issue.message;
  return {
    bad: { error: TO_FIX, fieldErrors },
  };
}

const checkSchema = z.object({
  id: z.string().uuid(),
  findings: z.string().trim().min(2, "Write what you found").max(2000),
  engineerId: z.string().max(40).optional(),
  promisedOn: z.union([z.literal(""), dayField("Pick a day, or leave empty")]),
  next: z.enum(["QUOTE", "GO", "FREE", "NO"], "Choose what happens next"),
});

const checkResult = {
  QUOTE: "Checked, price to be sent",
  GO: "Checked, and the customer has agreed to the repair",
  FREE: "Checked, repaired free of charge",
  NO: "Checked, can't be repaired",
};

export async function checkRepair(
  _prev: DocSaveState,
  formData: FormData,
): Promise<DocSaveState> {
  const staff = await requireStaff();
  const { v, bad } = read(formData, checkSchema);
  if (bad) return bad;
  const engineerId = await activeSigner(v.engineerId || null);
  return step(v.id, staff.id, async (job, tx) => {
    if (job.stage !== "CHECK") refuse(MOVED);
    if (v.promisedOn && date(v.promisedOn) < job.receivedOn)
      refuseField("promisedOn", "Can't be before the day it came in");
    const status: RepairStatus =
      v.next === "QUOTE" ? "CHECKED" : v.next === "NO" ? "READY" : "REPAIRING";
    await tx.repairJob.update({
      where: { id: v.id },
      data: {
        status,
        findings: v.findings,
        engineerId,
        promisedOn: v.promisedOn ? date(v.promisedOn) : null,
        free: v.next === "FREE",
        ...(v.next === "NO"
          ? {
              outcome: "NOT_REPAIRED" as const,
              finishedOn: date(dhakaToday()),
              workDone: null,
              partsReplaced: null,
            }
          : {}),
      },
    });
    return { detail: checkResult[v.next] };
  });
}

/** They said yes without a quotation, or before answering it. */
export async function startRepair(id: string): Promise<AdminActionState> {
  const staff = await requireStaff();
  if (!idSchema.safeParse(id).success) return { error: "Invalid request." };
  return step(id, staff.id, async (job, tx) => {
    if (job.stage !== "QUOTE" && job.stage !== "ANSWER") refuse(MOVED);
    await tx.repairJob.update({ where: { id }, data: { status: "REPAIRING" } });
    return { detail: "The customer agreed to the repair" };
  });
}

const finishSchema = z.object({
  id: z.string().uuid(),
  outcome: z.enum(["REPAIRED", "NOT_REPAIRED"], "Choose how it ended"),
  workDone: z.string().trim().min(2, "Write what was done").max(2000),
  partsReplaced: long.optional(),
  finishedOn: dayField("Pick the day"),
});

export async function finishRepair(
  _prev: DocSaveState,
  formData: FormData,
): Promise<DocSaveState> {
  const staff = await requireStaff();
  const { v, bad } = read(formData, finishSchema);
  if (bad) return bad;
  return step(v.id, staff.id, async (job, tx) => {
    if (job.stage !== "REPAIR") refuse(MOVED);
    if (v.finishedOn > dhakaToday())
      refuseField("finishedOn", "Can't be after today");
    if (date(v.finishedOn) < job.receivedOn)
      refuseField("finishedOn", "Can't be before the day it came in");
    const repaired = v.outcome === "REPAIRED";
    await tx.repairJob.update({
      where: { id: v.id },
      data: {
        status: "READY",
        outcome: v.outcome as RepairOutcome,
        workDone: v.workDone,
        partsReplaced: repaired ? (v.partsReplaced ?? null) : null,
        finishedOn: date(v.finishedOn),
        // Whoever finishes it did the work, when nobody was named
        engineerId: job.engineerId ?? staff.id,
      },
    });
    return { detail: repaired ? "Repaired" : "Couldn't be repaired" };
  });
}

const returnSchema = z.object({
  id: z.string().uuid(),
  returnedOn: dayField("Pick the day"),
  returnedTo: z.string().trim().min(2, "Enter who took it").max(120),
});

export async function returnRepair(
  _prev: DocSaveState,
  formData: FormData,
): Promise<DocSaveState> {
  const staff = await requireStaff();
  const { v, bad } = read(formData, returnSchema);
  if (bad) return bad;
  return step(v.id, staff.id, async (job, tx) => {
    const declined = job.stage === "DECLINED";
    if (job.stage !== "READY" && !declined) refuse(MOVED);
    if (job.challan && job.challan.status !== "DELIVERED")
      refuse(
        `It goes back on delivery challan ${job.challan.number}. Mark that delivered instead.`,
      );
    if (v.returnedOn > dhakaToday())
      refuseField("returnedOn", "Can't be after today");
    if (date(v.returnedOn) < (job.finishedOn ?? job.receivedOn))
      refuseField(
        "returnedOn",
        job.finishedOn
          ? "Can't be before the day it was finished"
          : "Can't be before the day it came in",
      );
    await tx.repairJob.update({
      where: { id: v.id },
      data: {
        status: "RETURNED",
        returnedOn: date(v.returnedOn),
        returnedTo: v.returnedTo,
        ...(declined ? declinedResult(date(v.returnedOn)) : {}),
      },
    });
    return { detail: `Returned to ${v.returnedTo}` };
  });
}

/** The customer changed their mind: it goes back as it is. */
export async function stopRepair(id: string): Promise<AdminActionState> {
  const staff = await requireStaff();
  if (!idSchema.safeParse(id).success) return { error: "Invalid request." };
  return step(id, staff.id, async (job, tx) => {
    if (job.stage === "READY" || job.stage === "RETURNED") refuse(MOVED);
    await tx.repairJob.update({
      where: { id },
      data: {
        status: "READY",
        outcome: "NOT_REPAIRED",
        // Empty when it was never checked, so undoing leads back to there
        workDone: job.stage === "CHECK" ? null : STOPPED_REASON,
        partsReplaced: null,
        finishedOn: date(dhakaToday()),
      },
    });
    return { detail: "No repair wanted, goes back as it is" };
  });
}

/** Back to the step before, for something recorded by mistake. What was written stays. */
export async function undoRepairStep(id: string): Promise<AdminActionState> {
  const staff = await requireStaff();
  if (!idSchema.safeParse(id).success) return { error: "Invalid request." };
  return step(id, staff.id, async (job, tx) => {
    const to = (
      status: RepairStatus,
      data: Parameters<typeof tx.repairJob.update>[0]["data"] = {},
    ) => tx.repairJob.update({ where: { id }, data: { ...data, status } });
    const unfinished = { outcome: null, finishedOn: null };
    switch (job.status) {
      case "RECEIVED":
        return refuse("Nothing to undo yet.");
      case "RETURNED":
        // Handed back on a declined price: it never was "ready"
        await (job.workDone === DECLINED_REASON &&
        job.quotation?.status === "DECLINED"
          ? to("CHECKED", {
              ...unfinished,
              workDone: null,
              returnedOn: null,
              returnedTo: null,
            })
          : to("READY", { returnedOn: null, returnedTo: null }));
        return { detail: "Undone: not returned yet" };
      case "READY":
        if (job.certificates.length)
          refuse(
            `Warranty certificate ${job.certificates[0].number} was made for this repair. Void it first.`,
          );
        if (job.challan)
          refuse(
            `It's on delivery challan ${job.challan.number}. Cancel that first.`,
          );
        // Without notes on the work it went straight from the check to here
        if (!job.workDone) await to("RECEIVED", unfinished);
        else if (job.workDone === STOPPED_REASON)
          await to("CHECKED", { ...unfinished, workDone: null });
        else
          await to(
            job.quotation?.status === "ACCEPTED" ||
              job.quotation?.status === "INVOICED"
              ? "CHECKED"
              : "REPAIRING",
            unfinished,
          );
        return { detail: "Undone: not finished yet" };
      case "REPAIRING":
        await (job.free ? to("RECEIVED", { free: false }) : to("CHECKED"));
        return { detail: "Undone: no go-ahead yet" };
      case "CHECKED":
        if (job.quotation)
          refuse(
            `Quotation ${job.quotation.number} was made for this repair. To change what was found, use Edit.`,
          );
        await to("RECEIVED");
        return { detail: "Undone: to be checked again" };
    }
  });
}

/** Admins only. */
export async function deleteRepair(id: string): Promise<AdminActionState> {
  await requireAdmin();
  if (!idSchema.safeParse(id).success) return { error: "Invalid request." };
  const done = await inTurn(async (tx) => {
    const job = await holdJob(tx, id);
    if (job.certificates.length)
      refuse(
        `Warranty certificate ${job.certificates[0].number} was made for it. Void it first.`,
      );
    if (job.challan)
      refuse(
        `It's on delivery challan ${job.challan.number}, so it stays on record.`,
      );
    await tx.activity.deleteMany({
      where: { subjectType: "REPAIR", subjectId: id },
    });
    await tx.reminder.deleteMany({ where: { kind: "REPAIR", subjectId: id } });
    await tx.repairJob.delete({ where: { id } });
    return {};
  });
  if ("refused" in done) return done.refused;
  redirect("/admin/repairs");
}
