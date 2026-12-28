// src/lib/backup/run.ts
// Makes a backup: copies the database, stores the file privately at Cloudinary (another
// company than the database's), reads it back to be sure, and clears out old ones.
import "server-only";
import { createHash } from "node:crypto";
import {
  destroyPrivateData,
  getPrivateData,
  MAX_DATA_BYTES,
  putPrivateData,
  UPLOAD_FOLDERS,
} from "@/lib/images/cloudinary";
import { mailConfigured, sendMail } from "@/lib/mail/send";
import {
  absoluteUrl,
  button,
  esc,
  heading,
  layout,
  paragraph,
  textLines,
} from "@/lib/mail/templates";
import { prisma } from "@/lib/prisma";
import { getSalesSettings, getSiteSettings } from "@/lib/settings";
import { openCopy, takeCopy } from "./copy";
import { backupFileName, outdated, STUCK_MINUTES } from "./keep";

export type BackupResult = { ok: true } | { ok: false; error: string };

const onLiveSite = () => process.env.VERCEL_ENV === "production";

/** Kept apart, so clearing out old ones on a developer's computer can't touch the real ones. */
const folder = () =>
  `${UPLOAD_FOLDERS.backups}/${onLiveSite() ? "live" : "local"}`;

/** Whether the nightly job runs here, and what's missing when it doesn't. */
export function nightlyState(): "on" | "local" | "no-secret" {
  if (!onLiveSite()) return "local";
  return process.env.CRON_SECRET ? "on" : "no-secret";
}

const sha256 = (data: Buffer) =>
  createHash("sha256").update(data).digest("hex");

const copyDatabase = () =>
  prisma.$transaction(
    async (tx) => {
      await tx.$executeRawUnsafe("SET TRANSACTION READ ONLY");
      return takeCopy((sql, params = []) => tx.$queryRawUnsafe(sql, ...params));
    },
    // Everything as it was at one moment, while people keep working
    { isolationLevel: "RepeatableRead", maxWait: 15_000, timeout: 120_000 },
  );

export async function makeBackup(by: string | null): Promise<BackupResult> {
  const running = await prisma.backup.findFirst({
    where: {
      status: "RUNNING",
      createdAt: { gt: new Date(Date.now() - STUCK_MINUTES * 60_000) },
    },
    select: { id: true },
  });
  if (running)
    return { ok: false, error: "A backup is being made already. Wait a bit." };

  const row = await prisma.backup.create({
    data: { automatic: by === null, madeBy: by },
  });
  try {
    const data = await copyDatabase();
    const { records } = openCopy(data);
    if (data.length > MAX_DATA_BYTES)
      throw new Error("The copy is too big for the file storage's limit.");
    const file = `${folder()}/${backupFileName(row.createdAt).replace(".gz", "")}-${row.id.slice(-12)}.gz`;
    const checksum = sha256(data);
    // Noted first, so a file that can't be read back is still cleared out later
    await prisma.backup.update({ where: { id: row.id }, data: { file } });
    await putPrivateData(file, data);
    if (sha256(await getPrivateData(file)) !== checksum)
      throw new Error("The stored file isn't the same as the copy.");
    await prisma.backup.update({
      where: { id: row.id },
      data: { status: "DONE", size: data.length, records, checksum },
    });
  } catch (e) {
    const problem = (e as Error).message.slice(0, 500);
    console.error("[backup] failed:", problem);
    await prisma.backup.update({
      where: { id: row.id },
      data: { status: "FAILED", problem },
    });
    return { ok: false, error: `The backup failed. ${problem}` };
  }
  // The new one is safe whatever happens here; the next run tries again
  await clearOut().catch((e) =>
    console.error("[backup] clearing out failed:", (e as Error).message),
  );
  return { ok: true };
}

async function clearOut() {
  const rows = await prisma.backup.findMany({
    select: { id: true, status: true, createdAt: true, file: true },
  });
  for (const r of outdated(rows)) {
    // Never a file from the other folder, even if this list was copied from there
    if (r.file && !r.file.startsWith(`${folder()}/`)) continue;
    if (r.file && !(await destroyPrivateData(r.file))) continue;
    await prisma.backup.delete({ where: { id: r.id } });
  }
}

/** The nightly job. If it fails, the people in Settings → Alert emails hear about it. */
export async function nightlyBackup(): Promise<BackupResult> {
  let result: BackupResult;
  try {
    result = await makeBackup(null);
  } catch (e) {
    // The database itself didn't answer
    console.error("[backup] failed:", (e as Error).message);
    result = { ok: false, error: "The database didn't answer." };
  }
  if (!result.ok)
    await tellAdmins(result.error).catch((e) =>
      console.error("[backup] email failed:", (e as Error).message),
    );
  return result;
}

async function tellAdmins(problem: string) {
  if (!mailConfigured()) return;
  const saved = await getSalesSettings().then(
    (s) => s.alertEmails,
    () => [],
  );
  // Without the database, the address the website sends from has to do
  const own = process.env.SMTP_USER;
  const to = saved.length ? saved : own?.includes("@") ? [own] : [];
  if (!to.length) return;
  const link = absoluteUrl("/admin/backups");
  const what =
    "Last night's backup of the back office wasn't made. Earlier backups are still there. Open the backups page and make one now; if that fails too, ask whoever looks after the website.";
  await sendMail({
    to,
    subject: "Last night's backup failed",
    html: layout({
      preheader: problem,
      settings: await getSiteSettings(),
      forStaff: true,
      body: [
        heading("Last night's backup failed"),
        paragraph(what),
        paragraph(esc(problem)),
        button("Open backups", link),
      ].join(""),
    }),
    text: textLines(["Last night's backup failed", "", what, problem, link]),
  });
}
