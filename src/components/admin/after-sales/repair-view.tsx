// src/components/admin/after-sales/repair-view.tsx
// One repair job: where it stands, the form for its next step, its paper and what belongs to
// it. It only draws what it's given.

import { PencilLine } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { StepsCard } from "@/components/admin/sales/deal-flow";
import { DocRow, DocRows } from "@/components/admin/shared/lists/doc-rows";
import { Pill } from "@/components/admin/shared/page/badges";
import { PdfButtons } from "@/components/admin/shared/page/document-buttons";
import { Panel } from "@/components/admin/shared/page/panel";
import {
  Facts,
  HeroCall,
  HeroWhatsApp,
  heroButton,
  RecordHero,
} from "@/components/admin/shared/page/record-hero";
import { card } from "@/components/admin/shared/styles";
import {
  RepairReceiptSheet,
  ServiceReportSheet,
} from "@/components/documents/repair-sheet";
import type { RepairLine, RepairView } from "@/lib/admin/after-sales/repairs";
import {
  deliveryStatusName,
  orderStatusName,
  quotationStatusName,
} from "@/lib/admin/shared/labels";
import { repairMessage, whatsappTo } from "@/lib/admin/shared/messages";
import { formatPrice } from "@/lib/catalog/format";
import { formatDay } from "@/lib/dates";
import { formatPhone } from "@/lib/forms/phone";
import type { RepairDoc } from "@/lib/repairs/document";
import {
  equipmentName,
  isLate,
  repairSteps,
  stageName,
  stageTone,
} from "@/lib/repairs/repairs";
import { RepairPapers } from "./repair-papers";
import {
  CheckForm,
  DeleteRepair,
  FinishForm,
  PriceStep,
  StopRepair,
  UndoStep,
} from "./repair-steps";

const link = "tabular-nums hover:text-primary hover:underline";

const JobRows = ({ rows }: { rows: RepairLine[] }) => (
  <DocRows>
    {rows.map((r) => (
      <DocRow
        key={r.id}
        href={`/admin/repairs/${r.id}`}
        title={r.number}
        note={`${equipmentName(r)} · ${formatDay(r.receivedOn)}`}
      >
        <Pill tone={stageTone[r.stage]}>{stageName[r.stage]}</Pill>
      </DocRow>
    ))}
  </DocRows>
);

export function RepairJobView({
  r,
  doc,
  me,
  staff,
  today,
  history,
  reminder,
}: {
  r: RepairView;
  doc: RepairDoc;
  me: { id: string; name: string; role: string };
  /** Who can be put in charge of it. */
  staff: { id: string; name: string; designation: string | null }[];
  today: string;
  /** Notes and timeline. */
  history: ReactNode;
  /** The reminder box. */
  reminder: ReactNode;
}) {
  const { stage } = r;
  const customer = r.company || r.name;
  const what = equipmentName(r);
  const paper = doc.job.outcome ? "report" : "receipt";
  const pdf = (p: "receipt" | "report") => `/admin/repairs/${r.id}/pdf/${p}`;
  const late = isLate(r, today);

  const steps = repairSteps(r).map((s) => ({
    ...s,
    summary: {
      received: `${formatDay(r.receivedOn)}${r.broughtBy ? `, by ${r.broughtBy}` : ""}`,
      checked:
        s.state !== "done"
          ? "What's wrong with it"
          : r.findings
            ? r.engineer
              ? `By ${r.engineer.name}`
              : "Problem found"
            : "Not checked",
      price: r.free
        ? "Free of charge"
        : r.quotation
          ? formatPrice(r.quotation.total)
          : s.state === "done"
            ? "Without a quotation"
            : s.state === "skipped"
              ? "Not needed"
              : "Quotation, then their yes",
      repaired:
        r.finishedOn && r.outcome ? formatDay(r.finishedOn) : "Work and parts",
      returned: r.returnedOn
        ? `${formatDay(r.returnedOn)}, to ${r.returnedTo}`
        : "With challan and report",
    }[s.key],
    docs:
      s.key === "price" && r.quotation
        ? [
            {
              id: r.quotation.id,
              number: r.quotation.number,
              href: `/admin/quotations/${r.quotation.id}`,
              status: r.quotation.status,
              statusLabel: quotationStatusName[r.quotation.status],
              current: false,
            },
            ...(r.quotation.order
              ? [
                  {
                    id: r.quotation.order.id,
                    number: r.quotation.order.number,
                    href: `/admin/orders/${r.quotation.order.id}`,
                    status: r.quotation.order.status,
                    statusLabel: orderStatusName[r.quotation.order.status],
                    current: false,
                  },
                ]
              : []),
          ]
        : s.key === "returned" && r.challan
          ? [
              {
                id: r.challan.id,
                number: r.challan.number,
                href: `/admin/deliveries/${r.challan.id}`,
                status: r.challan.status,
                statusLabel: deliveryStatusName[r.challan.status],
                current: false,
              },
            ]
          : [],
  }));

  /** The last step, by the name used in "Undo". */
  const lastStep =
    stage === "RETURNED"
      ? "Returned"
      : r.status === "READY"
        ? r.outcome === "REPAIRED"
          ? "Repaired"
          : "Not repaired"
        : r.status === "REPAIRING"
          ? "Go-ahead for the repair"
          : r.status === "CHECKED" && !r.quotation
            ? "Checked"
            : null;

  const next = {
    CHECK: {
      title: "Next: check it",
      description: `The customer says: ${r.problem}`,
      body: (
        <CheckForm
          id={r.id}
          staff={staff}
          engineerId={r.engineerId ?? me.id}
          findings={r.findings ?? ""}
          promisedOn={r.promisedOn ?? ""}
          receivedOn={r.receivedOn}
        />
      ),
    },
    QUOTE: {
      title: r.quotation
        ? `Next: send quotation ${r.quotation.number}`
        : "Next: send a price",
      description:
        "When the customer accepts the quotation, the job moves on by itself.",
      body: (
        <PriceStep
          id={r.id}
          quotation={r.quotation && { ...r.quotation, sent: false }}
          together={
            1 +
            r.visit.filter((j) => j.stage === "QUOTE" && !j.quotation).length
          }
        />
      ),
    },
    ANSWER: {
      title: "Waiting for the customer's answer",
      description: `Quotation ${r.quotation?.number} was sent. When it's marked accepted, the job moves on by itself.`,
      body: (
        <PriceStep
          id={r.id}
          quotation={r.quotation && { ...r.quotation, sent: true }}
          together={1}
        />
      ),
    },
    REPAIR: {
      title: "Next: repair it",
      description: r.free
        ? "Free of charge."
        : r.quotation
          ? `Quotation ${r.quotation.number} is agreed.`
          : "The customer has agreed.",
      body: (
        <FinishForm
          id={r.id}
          receivedOn={r.receivedOn}
          workDone={r.workDone ?? ""}
          partsReplaced={r.partsReplaced ?? ""}
        />
      ),
    },
    DECLINED: {
      title: "Next: give it back unrepaired",
      description: `The customer declined quotation ${r.quotation?.number}. To offer another price, make a copy of it.`,
      body: <RepairPapers r={r} />,
    },
    READY: {
      title:
        r.outcome === "REPAIRED"
          ? "Next: give it back"
          : "Next: give it back unrepaired",
      description: "The papers that go with it, in order.",
      body: <RepairPapers r={r} />,
    },
    RETURNED: {
      title: "Papers",
      description: "What went with it, and what still has to be made.",
      body: <RepairPapers r={r} />,
    },
  }[stage];

  return (
    <>
      <RecordHero
        back={{ href: "/admin/repairs", label: "Repairs" }}
        title={customer}
        badge={
          <Pill tone={stageTone[stage]}>
            {stageName[stage]}
            {r.outcome === "NOT_REPAIRED" ? ", not repaired" : ""}
          </Pill>
        }
        description={[r.number, r.company && r.name, what]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <>
            <HeroCall phone={r.phone} />
            <HeroWhatsApp
              href={whatsappTo(r.phone, repairMessage(r, me.name))}
            />
            <PdfButtons
              href={pdf(paper)}
              className={heroButton}
              what={paper === "report" ? "Service Report" : "Receipt"}
            />
            <Link href={`/admin/repairs/${r.id}/edit`} className={heroButton}>
              <PencilLine className="size-4" aria-hidden="true" />
              Edit
            </Link>
          </>
        }
        facts={[
          { label: "Equipment", value: what },
          { label: "Serial number", value: r.serial ?? "Not given" },
          { label: "Received", value: formatDay(r.receivedOn) },
          r.returnedOn
            ? { label: "Returned", value: formatDay(r.returnedOn) }
            : {
                label: "Promised for",
                value: r.promisedOn
                  ? `${formatDay(r.promisedOn)}${late ? " (late)" : ""}`
                  : "No day promised",
              },
        ]}
      />

      <StepsCard title="Repair progress" steps={steps} className="mb-5" />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 space-y-5">
          <Panel id="next" title={next.title} description={next.description}>
            {next.body}
          </Panel>
          <div className={card}>
            {paper === "report" ? (
              <ServiceReportSheet
                r={doc}
                className="rounded-[inherit] border-0 shadow-none"
              />
            ) : (
              <RepairReceiptSheet
                r={doc}
                className="rounded-[inherit] border-0 shadow-none"
              />
            )}
          </div>
          <Panel title="Notes and history">{history}</Panel>
        </div>

        <div className="min-w-0 space-y-5">
          {paper === "report" ? (
            <Panel
              title="Repair receipt"
              description="What they got when they left it here."
            >
              <div className="flex flex-wrap gap-2">
                <PdfButtons href={pdf("receipt")} what="Receipt" />
              </div>
            </Panel>
          ) : null}

          {r.visit.length ? (
            <Panel title="Received together" bodyClassName="p-2">
              <JobRows rows={r.visit} />
            </Panel>
          ) : null}

          {r.before.length ? (
            <Panel
              title="The same equipment"
              description="Other repairs with this serial number."
              bodyClassName="p-2"
            >
              <JobRows rows={r.before} />
            </Panel>
          ) : null}

          <Panel title="Details">
            <Facts
              items={[
                {
                  label: "Customer",
                  value: r.customerId ? (
                    <Link
                      href={`/admin/customers/${r.customerId}`}
                      className={link}
                    >
                      {customer}
                    </Link>
                  ) : (
                    customer
                  ),
                },
                { label: "Phone", value: formatPhone(r.phone) },
                { label: "Brought by", value: r.broughtBy },
                { label: "Looked after by", value: r.engineer?.name },
                {
                  label: "Finished",
                  value: r.finishedOn ? formatDay(r.finishedOn) : null,
                },
                { label: "Taken by", value: r.returnedTo },
                { label: "Received by", value: r.createdBy?.name },
              ]}
            />
          </Panel>

          {stage === "RETURNED" ? null : (
            <Panel title="Reminder">{reminder}</Panel>
          )}

          {lastStep || stage === "CHECK" || me.role === "ADMIN" ? (
            <Panel title="More">
              <div className="flex flex-wrap items-start gap-2">
                {lastStep ? <UndoStep id={r.id} label={lastStep} /> : null}
                {stage === "CHECK" ? <StopRepair id={r.id} /> : null}
                {me.role === "ADMIN" ? (
                  <DeleteRepair id={r.id} number={r.number} />
                ) : null}
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                Only admins can delete.
              </p>
            </Panel>
          ) : null}
        </div>
      </div>
    </>
  );
}
