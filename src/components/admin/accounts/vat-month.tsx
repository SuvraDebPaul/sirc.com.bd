// src/components/admin/accounts/vat-month.tsx
// One month on the VAT page: the figures, documents without a form, forms issued and
// purchases. It only draws what it's given.

import {
  FigureAlert,
  FigureBox,
  FigureRow,
  SplitCard,
} from "@/components/admin/shared/lists/figure-cards";
import { LineStep, ListLine } from "@/components/admin/shared/lists/list-line";
import { EmptyState } from "@/components/admin/shared/lists/list-page";
import { Panel } from "@/components/admin/shared/page/panel";
import type { vatMonth } from "@/lib/admin/accounts/vat";
import { formatDay } from "@/lib/dates";
import { daysLate } from "@/lib/reports/figures";
import { plural } from "@/lib/todo/todo";
import { LARGE_SALE } from "@/lib/vat/forms";
import { money, Notice, percent } from "./report-parts";

const lines = "@container p-2";

export function VatMonth({
  m,
  today,
}: {
  m: Awaited<ReturnType<typeof vatMonth>>;
  today: string;
}) {
  const net = m.vat - m.boughtVat;
  const incomplete = m.bought.filter((b) => !b.bill || !b.bin).length;
  const daysLeft = daysLate(today, m.due);
  return (
    <div className="space-y-5">
      <FigureRow>
        <SplitCard
          label={net < 0 ? "VAT on purchases above sales" : "VAT left to pay"}
          count={m.vat}
          figure={money(Math.abs(net))}
          what="if all purchase VAT can be claimed"
          parts={
            net > 0 && m.boughtVat > 0
              ? [
                  {
                    n: m.boughtVat,
                    show: money(m.boughtVat),
                    text: "paid on purchases",
                    colour: "bg-white/50",
                  },
                  {
                    n: net,
                    show: percent((net / m.vat) * 100),
                    text: "left to pay",
                    colour: "bg-[#f47230]",
                  },
                ]
              : []
          }
        />
        <FigureBox label="VAT on sales" value={money(m.vat)} empty={!m.vat}>
          {m.credits.vat
            ? `After ${money(m.credits.vat)} on credit notes`
            : `On sales of ${money(m.sales.value)}`}
        </FigureBox>
        <FigureBox
          label="VAT on purchases"
          value={money(m.boughtVat)}
          empty={!m.boughtVat}
        >
          Claim what your accountant agrees
        </FigureBox>
        <FigureBox label="Return due" value={formatDay(m.due)}>
          {daysLeft > 0 && daysLeft <= 7 ? (
            <FigureAlert>{plural(daysLeft, "day")} left</FigureAlert>
          ) : m.due === today ? (
            <FigureAlert>Today</FigureAlert>
          ) : (
            "Or the next working day"
          )}
        </FigureBox>
      </FigureRow>

      {m.missing.length ? (
        <Panel
          title={`Still without a VAT form (${m.missing.length})`}
          description="Dated this month. Not in the figures above until a form is issued."
          bodyClassName={lines}
        >
          <ul>
            {m.missing.map((d) => {
              const sale = d.kind === "INVOICE";
              return (
                <ListLine
                  key={d.id}
                  href={`/admin/${sale ? "invoices" : "credit-notes"}/${d.id}`}
                  title={d.party}
                  label={sale ? "Invoice" : "Credit note"}
                  tone="amber"
                  detail={d.number}
                  amount={money(d.total)}
                  when={formatDay(d.day)}
                >
                  <LineStep
                    href={`/admin/vat/new?${sale ? "invoice" : "credit"}=${d.id}`}
                    label={`Issue Mushak ${sale ? "6.3" : "6.7"}`}
                    title={d.number}
                  />
                </ListLine>
              );
            })}
          </ul>
        </Panel>
      ) : null}

      <Panel
        title="Forms issued"
        description="Mushak 6.3 for sales, 6.7 for credit notes."
        bodyClassName="p-0"
      >
        {m.rates.length ? (
          <ul
            aria-label="Sales by VAT rate, after credit notes"
            className="flex flex-wrap gap-2 border-b border-border/60 px-5 py-3 text-[13px]"
          >
            {m.rates.map((r) => (
              <li
                key={r.rate}
                className="rounded-full bg-foreground/[0.05] px-3 py-1 text-muted-foreground tabular-nums"
              >
                <span className="font-semibold text-foreground">
                  {r.rate ? `At ${r.rate}%` : "No VAT"}
                </span>{" "}
                {money(r.value)}
                {r.vat ? `, VAT ${money(r.vat)}` : ""}
              </li>
            ))}
          </ul>
        ) : null}
        {m.rows.length ? (
          <div className={lines}>
            <ul>
              {m.rows.map((r) => {
                const sale = r.kind === "INVOICE";
                const sign = sale ? 1 : -1;
                const href = `/admin/vat/${r.id}`;
                return (
                  <ListLine
                    key={r.id}
                    href={href}
                    title={r.buyer}
                    label={
                      r.cancelled
                        ? "Cancelled"
                        : `Mushak ${sale ? "6.3" : "6.7"}`
                    }
                    tone={r.cancelled ? "gray" : sale ? "green" : "violet"}
                    detail={[
                      r.number,
                      r.source?.number,
                      r.bin ? `BIN ${r.bin}` : "No BIN",
                      !r.cancelled &&
                        sale &&
                        r.value + r.vat > LARGE_SALE &&
                        "also in Mushak 6.10",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    about={
                      r.cancelled ? null : `Value ${money(sign * r.value)}`
                    }
                    amount={r.cancelled ? null : `${money(sign * r.vat)} VAT`}
                    when={formatDay(r.day)}
                  >
                    <LineStep href={href} label="Open form" title={r.number} />
                  </ListLine>
                );
              })}
            </ul>
          </div>
        ) : (
          <EmptyState
            title="No forms this month"
            text="Open a sent invoice and issue its Mushak 6.3."
          />
        )}
      </Panel>

      {m.bought.length ? (
        <Panel
          title="VAT on purchases"
          description="Received purchases with VAT on the supplier's bill, less their credit notes. VAT paid at customs isn't here."
          bodyClassName={lines}
        >
          {incomplete ? (
            <div className="px-1 pt-1 pb-2">
              <Notice>
                {plural(incomplete, "purchase")}{" "}
                {incomplete === 1 ? "has" : "have"} no bill number or supplier
                BIN. VAT can only be claimed with the supplier&apos;s valid
                Mushak 6.3.
              </Notice>
            </div>
          ) : null}
          <ul>
            {m.bought.map((b) => {
              const lacks = [!b.bill && "bill number", !b.bin && "BIN"].filter(
                Boolean,
              );
              const href = `/admin/purchases/${b.id}`;
              return (
                <ListLine
                  key={b.id}
                  href={href}
                  title={b.supplier}
                  label={lacks.length ? `No ${lacks.join(" or ")}` : "Complete"}
                  tone={lacks.length ? "amber" : "green"}
                  detail={[
                    b.number,
                    b.bill && `bill ${b.bill}`,
                    b.bin && `BIN ${b.bin}`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  about={`Value ${money(b.value)}`}
                  amount={`${money(b.vat)} VAT`}
                  when={formatDay(b.day)}
                >
                  <LineStep
                    href={href}
                    label="Open purchase"
                    title={b.number}
                  />
                </ListLine>
              );
            })}
          </ul>
        </Panel>
      ) : null}
      {m.kept || m.taxPaid ? (
        <p className="px-1 text-sm text-muted-foreground">
          Also this month, VAT and AIT together: customers kept back{" "}
          {money(m.kept)}, and you paid {money(m.taxPaid)} to the government.
          Your accountant splits these for the return.
        </p>
      ) : null}
    </div>
  );
}
