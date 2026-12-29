// src/components/admin/after-sales/repair-list.tsx
// The cards and lines of the repairs page. They only draw what they're given.

import { DayGroups } from "@/components/admin/shared/lists/day-groups";
import {
  FigureAlert,
  FigureBox,
  FigureLink,
  FigureRow,
  SplitCard,
} from "@/components/admin/shared/lists/figure-cards";
import {
  LineContact,
  LineStep,
  ListLine,
  lineAction,
} from "@/components/admin/shared/lists/list-line";
import { PdfIcon } from "@/components/admin/shared/pdf-icon";
import type {
  getRepairFigures,
  RepairLine,
} from "@/lib/admin/after-sales/repairs";
import { repairMessage } from "@/lib/admin/shared/messages";
import { formatDay } from "@/lib/dates";
import { formatPhone } from "@/lib/forms/phone";
import {
  equipmentName,
  inWorkshop,
  isLate,
  stageName,
  stageStep,
  stageTone,
} from "@/lib/repairs/repairs";
import { plural } from "@/lib/todo/todo";

export const RepairFigures = ({
  f,
  status,
}: {
  f: Omit<Awaited<ReturnType<typeof getRepairFigures>>, "staff">;
  status?: string;
}) => {
  const here = f.check + f.price + f.repair + f.ready;
  return (
    <FigureRow>
      <SplitCard
        label="Here now"
        count={here}
        what={here === 1 ? "repair job" : "repair jobs"}
        parts={[
          { n: f.check, text: "to check", colour: "bg-white/80" },
          { n: f.price, text: "price", colour: "bg-white/55" },
          { n: f.repair, text: "to repair", colour: "bg-white/35" },
          { n: f.ready, text: "to return", colour: "bg-white/20" },
        ]}
      />
      <FigureLink
        href="/admin/repairs?status=LATE"
        current={status === "LATE"}
        label="Past the promised day"
        value={f.late}
        empty={!f.late}
      >
        {f.late ? (
          <FigureAlert>Call the customer</FigureAlert>
        ) : (
          "Everything is on time"
        )}
      </FigureLink>
      <FigureLink
        href="/admin/repairs?status=RETURN"
        current={status === "RETURN"}
        label="Ready to give back"
        value={f.ready}
        empty={!f.ready}
      >
        Repaired, or not wanted
      </FigureLink>
      <FigureBox
        label="Usual time here"
        value={f.days === null ? "–" : plural(f.days, "day")}
        empty={f.days === null}
      >
        {f.returned
          ? `${plural(f.returned, "job")} returned in 90 days`
          : "None returned in 90 days"}
      </FigureBox>
    </FigureRow>
  );
};

/** What the right-hand side of a line says about time. */
function when(r: RepairLine, today: string) {
  if (r.returnedOn) return `Returned ${formatDay(r.returnedOn)}`;
  if (!r.promisedOn) return null;
  return isLate(r, today) ? (
    <span className="font-medium text-red-700">
      Promised {formatDay(r.promisedOn)}
    </span>
  ) : (
    `Promised ${formatDay(r.promisedOn)}`
  );
}

/** Where the line's button goes: straight to the quotation form, else to the job's next step. */
const stepHref = (r: RepairLine) =>
  r.stage === "QUOTE"
    ? r.quotation
      ? `/admin/quotations/${r.quotation.id}`
      : `/admin/quotations/new?repair=${r.id}`
    : `/admin/repairs/${r.id}${inWorkshop(r.stage) ? "#next" : ""}`;

export const RepairLines = ({
  rows,
  today,
  sender,
}: {
  rows: RepairLine[];
  today: string;
  /** Who the WhatsApp messages say they're from. */
  sender: string;
}) => (
  <DayGroups rows={rows} day={(r) => r.receivedOn} today={today}>
    {(r) => {
      const title = r.company || r.name;
      return (
        <ListLine
          key={r.id}
          href={`/admin/repairs/${r.id}`}
          title={title}
          label={
            r.outcome === "NOT_REPAIRED" && r.stage !== "DECLINED"
              ? `${stageName[r.stage]}, not repaired`
              : stageName[r.stage]
          }
          tone={stageTone[r.stage]}
          detail={[
            r.number,
            formatPhone(r.phone),
            `received ${formatDay(r.receivedOn)}`,
            r.engineer && `with ${r.engineer.name}`,
          ]
            .filter(Boolean)
            .join(" · ")}
          about={
            <>
              {equipmentName(r)}
              <span className="text-muted-foreground">
                {r.serial ? ` · ${r.serial}` : ""} · {r.problem}
              </span>
            </>
          }
          when={when(r, today)}
        >
          <LineStep
            href={stepHref(r)}
            label={
              r.stage === "QUOTE" && r.quotation
                ? "Send quotation"
                : stageStep[r.stage]
            }
            title={r.number}
          />
          <LineContact
            phone={r.phone}
            message={repairMessage(r, sender)}
            title={title}
          />
          <a
            href={`/admin/repairs/${r.id}/pdf/${r.outcome ? "report" : "receipt"}`}
            target="_blank"
            rel="noopener"
            className={lineAction}
            title={r.outcome ? "Service Report PDF" : "Repair Receipt PDF"}
            aria-label={`${r.outcome ? "Service report" : "Receipt"} of ${r.number}`}
          >
            <PdfIcon className="size-[18px]" />
          </a>
        </ListLine>
      );
    }}
  </DayGroups>
);
