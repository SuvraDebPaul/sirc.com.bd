// src/components/admin/settings/backup-list.tsx
// The backups page: how fresh the last one is, all of them, and what they do and don't hold.
import { Download } from "lucide-react";
import { LineGroup } from "@/components/admin/shared/lists/list-line";
import {
  EmptyState,
  ListCard,
} from "@/components/admin/shared/lists/list-page";
import { Pill } from "@/components/admin/shared/page/badges";
import { Panel } from "@/components/admin/shared/page/panel";
import { btn, heroCard } from "@/components/admin/shared/styles";
import type { BackupsView } from "@/lib/admin/settings/backups";
import { formatAgo, formatDateTime } from "@/lib/admin/shared/format";
import { formatSize, KEEP_DAYS } from "@/lib/backup/keep";
import { cn } from "@/lib/utils";
import { BackupNow } from "./backup-now";

const count = new Intl.NumberFormat("en-US");

const nightlyText: Record<BackupsView["nightly"], string> = {
  on: "A new one is made every night, between 2 and 3.",
  local:
    "The nightly backup runs on the live website only. Here you can make one yourself.",
  "no-secret":
    "The nightly backup isn't switched on: add the CRON_SECRET variable in Vercel, then publish again.",
};

export function BackupHero({ data, now }: { data: BackupsView; now: number }) {
  const { last, late, nightly, storage } = data;
  const warning = !storage
    ? "File storage isn't set up on this server, so backups can't be saved."
    : last && late && nightly === "on"
      ? "Last night's backup is missing. Make one now, and check again tomorrow."
      : null;
  return (
    <section
      aria-label="Last backup"
      className={cn(
        heroCard,
        "mb-5 flex flex-wrap items-center justify-between gap-x-8 gap-y-5 p-5 sm:p-6",
      )}
    >
      <div className="min-w-0 max-w-xl">
        <p className="text-sm font-medium text-foreground/80">Last backup</p>
        <p className="mt-1.5 font-heading text-3xl font-semibold tracking-tight">
          {last ? formatAgo(last.createdAt, now) : "None yet"}
        </p>
        <p className="mt-2 text-sm text-foreground/75">
          {last
            ? `${formatDateTime(last.createdAt)} · ${count.format(last.records)} records. `
            : null}
          {nightlyText[nightly]}
        </p>
        {warning ? (
          <p className="mt-3 rounded-lg bg-white/12 px-3 py-2 text-sm font-medium">
            {warning}
          </p>
        ) : null}
      </div>
      {storage ? <BackupNow /> : null}
    </section>
  );
}

const Line = ({ b }: { b: BackupsView["rows"][number] }) => {
  const when = formatDateTime(b.createdAt);
  return (
    <li className="flex items-center gap-3 rounded-xl px-3 py-3 transition-colors hover:bg-[#f9f7f7]">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{when}</p>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted-foreground">
          <Pill
            tone={
              b.status === "DONE"
                ? "green"
                : b.status === "FAILED"
                  ? "red"
                  : "amber"
            }
          >
            {b.status === "DONE"
              ? "Complete"
              : b.status === "FAILED"
                ? "Failed"
                : "Being made"}
          </Pill>
          <span>{b.automatic ? "Nightly" : `Made by ${b.madeBy}`}</span>
          {b.status === "DONE" ? (
            <span className="tabular-nums">
              {count.format(b.records)} records · {formatSize(b.size)}
            </span>
          ) : null}
        </p>
        {b.status === "FAILED" && b.problem ? (
          <p className="mt-1 text-[13px] text-red-700">{b.problem}</p>
        ) : null}
      </div>
      {b.status === "DONE" ? (
        <a
          href={`/admin/backups/${b.id}/file`}
          aria-label={`Download the backup of ${when}`}
          className={cn(btn, "shrink-0")}
        >
          <Download className="size-4" aria-hidden="true" />
          <span className="max-sm:sr-only">Download</span>
        </a>
      ) : null}
    </li>
  );
};

export function BackupList({
  rows,
  now,
}: {
  rows: BackupsView["rows"];
  now: number;
}) {
  const recent = now - KEEP_DAYS * 86_400_000;
  const groups = [
    {
      title: `Last ${KEEP_DAYS} days`,
      rows: rows.filter((r) => r.createdAt.getTime() > recent),
    },
    {
      title: "Older, one a month",
      rows: rows.filter((r) => r.createdAt.getTime() <= recent),
    },
  ].filter((g) => g.rows.length);
  return (
    <ListCard>
      {groups.length ? (
        groups.map((g) => (
          <LineGroup key={g.title} title={g.title} count={g.rows.length}>
            {g.rows.map((b) => (
              <Line key={b.id} b={b} />
            ))}
          </LineGroup>
        ))
      ) : (
        <EmptyState
          title="No backups yet"
          text="Press Back up now to make the first one."
        />
      )}
    </ListCard>
  );
}

const facts = [
  [
    "What's in a backup",
    "Everything typed into the back office: customers, leads, quotations, orders, challans, invoices, payments, purchases, stock, products, website texts and settings.",
  ],
  [
    "What isn't",
    "Photos and uploaded papers (they stay in Cloudinary; the backup holds the links to them) and passwords.",
  ],
  [
    "How long they're kept",
    `Every backup for ${KEEP_DAYS} days, then the first one of each month for a year. Older ones are removed by themselves.`,
  ],
  [
    "Keep one yourself too",
    "Download one now and then onto a USB drive. It holds your customers and prices, so keep it somewhere safe.",
  ],
  [
    "Putting one back",
    "Restoring replaces everything in the database, so it's done with a command on the computer that has the website's code, not from here. The steps are in the project's README.",
  ],
];

const oldLeadsFact = (waiting: number) => [
  "Old leads",
  `After each nightly backup, leads older than two years that never became an order are deleted, as the privacy policy promises. The customer goes too when there's nothing else about them: no quotation, order or other record, and no note or contact for two years. ${
    waiting
      ? `${count.format(waiting)} ${waiting === 1 ? "lead is" : "leads are"} due next time.`
      : "No leads are due now."
  }`,
];

export const BackupFacts = ({ oldLeads }: { oldLeads: number }) => (
  <Panel title="Good to know">
    <dl className="space-y-4 text-sm">
      {[...facts, oldLeadsFact(oldLeads)].map(([title, text]) => (
        <div key={title}>
          <dt className="font-semibold">{title}</dt>
          <dd className="mt-0.5 text-muted-foreground">{text}</dd>
        </div>
      ))}
    </dl>
  </Panel>
);
