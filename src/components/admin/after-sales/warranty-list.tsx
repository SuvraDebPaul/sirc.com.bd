// src/components/admin/after-sales/warranty-list.tsx
// The cards and lines of the warranties page. They only draw what they're given.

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
  LineGap,
  LineStep,
  ListLine,
  lineAction,
} from "@/components/admin/shared/lists/list-line";
import { PdfIcon } from "@/components/admin/shared/pdf-icon";
import {
  type getWarrantyFigures,
  type listWarranties,
  RECENT_DAYS,
} from "@/lib/admin/after-sales/warranties";
import { deliveryStatusName } from "@/lib/admin/shared/labels";
import { warrantyMessage } from "@/lib/admin/shared/messages";
import { formatDay } from "@/lib/dates";
import { formatPhone } from "@/lib/forms/phone";
import { plural } from "@/lib/todo/todo";
import {
  ENDING_DAYS,
  periodText,
  warrantyState,
} from "@/lib/warranty/warranty";

type Figures = Awaited<ReturnType<typeof getWarrantyFigures>>;

export const WarrantyFigures = ({
  f,
  status,
}: {
  f: Figures;
  status?: string;
}) => (
  <FigureRow>
    <SplitCard
      label="Under warranty now"
      count={f.product + f.repair}
      what={f.product + f.repair === 1 ? "certificate" : "certificates"}
      parts={[
        { n: f.product, text: "products", colour: "bg-white/55" },
        { n: f.repair, text: "repairs", colour: "bg-white/25" },
      ]}
    />
    <FigureLink
      href="/admin/warranties?status=TODO"
      current={status === "TODO"}
      label="Challans without one"
      value={f.toDo.length}
      empty={!f.toDo.length}
    >
      {f.toDo.length ? (
        <FigureAlert>
          {plural(
            f.toDo.reduce((n, d) => n + d.serials, 0),
            "serial number",
          )}{" "}
          waiting
        </FigureAlert>
      ) : (
        `None in the last ${RECENT_DAYS} days`
      )}
    </FigureLink>
    <FigureLink
      href="/admin/warranties?status=ENDING"
      current={status === "ENDING"}
      label="Ending soon"
      value={f.ending}
      empty={!f.ending}
    >
      In the next {ENDING_DAYS} days
    </FigureLink>
    <FigureBox label="Made this month" value={f.month} empty={!f.month}>
      Products and repairs
    </FigureBox>
  </FigureRow>
);

/** Recent challans whose serial numbers have no certificate. */
export const WarrantyToDo = ({
  rows,
  today,
}: {
  rows: Figures["toDo"];
  today: string;
}) => (
  <DayGroups rows={rows} day={(d) => d.date} today={today}>
    {(d) => {
      const title = d.company || d.name;
      return (
        <ListLine
          key={d.id}
          href={`/admin/deliveries/${d.id}`}
          title={title}
          label={deliveryStatusName[d.status]}
          tone={d.status === "DELIVERED" ? "green" : "blue"}
          detail={`${d.number} · ${formatDay(d.date)}`}
          about={d.products.join(", ")}
          when={plural(d.serials, "serial number")}
        >
          <LineStep
            href={`/admin/deliveries/${d.id}#warranty`}
            label="Make certificates"
            title={title}
          />
          <LineContact phone={d.phone} message={null} title={title} />
        </ListLine>
      );
    }}
  </DayGroups>
);

export const WarrantyLines = ({
  rows,
  today,
  sender,
}: {
  rows: Awaited<ReturnType<typeof listWarranties>>["rows"];
  today: string;
  /** Who the WhatsApp messages say they're from. */
  sender: string;
}) => (
  <DayGroups rows={rows} day={(w) => w.issueDate} today={today}>
    {(w) => {
      const title = w.company || w.name;
      const state = warrantyState(w, today);
      return (
        <ListLine
          key={w.id}
          href={`/admin/warranties/${w.id}`}
          title={title}
          label={state.label}
          tone={state.tone}
          detail={[
            w.number,
            w.kind === "REPAIR" ? "Repair" : w.delivery?.number,
            formatPhone(w.phone),
          ]
            .filter(Boolean)
            .join(" · ")}
          about={
            <>
              {w.productName}
              <span className="text-muted-foreground">
                {" · "}
                {w.serials.length > 3
                  ? `${w.serials.slice(0, 3).join(", ")} and ${w.serials.length - 3} more`
                  : w.serials.join(", ")}
              </span>
            </>
          }
          amount={`Until ${formatDay(w.endDate)}`}
          when={periodText(w.months)}
        >
          <LineStep
            href={`/admin/warranties/${w.id}`}
            label="Open certificate"
            title={w.number}
          />
          <LineContact
            phone={w.phone}
            message={w.voided ? null : warrantyMessage(w, sender)}
            title={title}
          />
          {w.voided ? (
            <LineGap />
          ) : (
            <a
              href={`/admin/warranties/${w.id}/pdf`}
              target="_blank"
              rel="noopener"
              className={lineAction}
              title="Certificate PDF"
              aria-label={`PDF of ${w.number}`}
            >
              <PdfIcon className="size-[18px]" />
            </a>
          )}
        </ListLine>
      );
    }}
  </DayGroups>
);
