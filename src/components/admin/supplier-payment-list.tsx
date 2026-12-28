// src/components/admin/supplier-payment-list.tsx
// The cards and lines of the payments made page. They only draw what they're given.
import { supplierPaymentMessage } from "@/lib/admin/format";
import type {
  getSupplierPaymentFigures,
  listSupplierPayments,
} from "@/lib/admin/supplier-payments";
import type { getSupplierFigures } from "@/lib/admin/suppliers";
import { formatPrice } from "@/lib/catalog/format";
import { formatMoney, TAKA } from "@/lib/purchases/money";
import { supplierPaymentState } from "@/lib/purchases/state";
import { dayOf, formatDay } from "@/lib/quotations/dates";
import { plural } from "@/lib/todo/todo";
import { DayGroups } from "./day-groups";
import { FigureAlert, FigureLink, FigureRow, SplitCard } from "./figure-cards";
import { LineContact, LineStep, ListLine } from "./list-line";

export function SupplierPaymentFigures({
  f,
  open,
  when,
  left,
}: {
  f: Awaited<ReturnType<typeof getSupplierPaymentFigures>>;
  /** What's still owed to suppliers. */
  open: Awaited<ReturnType<typeof getSupplierFigures>>;
  /** What the list is showing. */
  when?: string;
  left?: boolean;
}) {
  // Money for admins, a count for everyone else
  const figure = (s: { count: number; taka: number | null }) =>
    s.taka === null ? s.count : formatPrice(s.taka);
  return (
    <FigureRow>
      <SplitCard
        label="Payments this month"
        count={f.month.count}
        what={`${f.last.count} last month`}
        parts={[
          {
            n: f.monthAdvances,
            text: "with an advance left",
            colour: "bg-[#f47230]",
          },
          {
            n: f.month.count - f.monthAdvances,
            text: "fully used",
            colour: "bg-white/55",
          },
        ]}
      />
      <FigureLink
        href="/admin/supplier-payments?when=month"
        current={when === "month" && !left}
        label="Paid this month"
        value={figure(f.month)}
        empty={!f.month.count}
      >
        {f.last.taka === null
          ? "Payments recorded"
          : `${formatPrice(f.last.taka)} last month`}
      </FigureLink>
      <FigureLink
        href="/admin/supplier-payments?left=advance"
        current={left && !when}
        label="Advances not used"
        value={figure(f.advances)}
        empty={!f.advances.count}
      >
        {f.advances.count
          ? `${plural(f.advances.count, "payment")} to ${plural(f.advances.suppliers, "supplier")}`
          : "Every payment is on a purchase"}
      </FigureLink>
      <FigureLink
        href="/admin/purchases?status=UNPAID"
        label="Still to pay"
        value={figure(open.owed)}
        empty={!open.owed.count}
      >
        {open.owed.count ? (
          <>
            {open.owed.taka === null ? (
              <span>Suppliers waiting</span>
            ) : (
              <span>{plural(open.owed.count, "supplier")}</span>
            )}
            {open.late ? (
              <FigureAlert>{plural(open.late, "bill")} overdue</FigureAlert>
            ) : (
              <span>None overdue</span>
            )}
          </>
        ) : (
          "Every bill is paid"
        )}
      </FigureLink>
    </FigureRow>
  );
}

type Payment = Awaited<ReturnType<typeof listSupplierPayments>>["rows"][number];

export function SupplierPaymentLines({
  rows,
  today,
  sender,
}: {
  rows: Payment[];
  today: string;
  /** Who the WhatsApp messages say they're from. */
  sender: string;
}) {
  return (
    <DayGroups rows={rows} day={(p) => dayOf(p.date)} today={today}>
      {(p) => {
        const { supplier } = p;
        const href = `/admin/supplier-payments/${p.id}`;
        const paid = p.allocations.map((a) => a.purchase.number);
        const amount = formatMoney(p.amount, p.currency);
        return (
          <ListLine
            key={p.id}
            href={href}
            title={supplier.name}
            {...supplierPaymentState(p)}
            detail={[
              p.number,
              p.mode,
              p.reference,
              p.currency !== TAKA && `${formatPrice(p.amountTaka)} in taka`,
            ]
              .filter(Boolean)
              .join(" · ")}
            about={paid.length ? `For ${paid.join(", ")}` : null}
            amount={amount}
            when={formatDay(p.date)}
          >
            <LineStep
              {...(p.unused > 0 && p.payable
                ? { href: `${href}/edit`, label: "Put on purchase" }
                : { href, label: "Open payment" })}
              title={`${p.number}, ${supplier.name}`}
            />
            <LineContact
              phone={supplier.phone}
              email={supplier.email}
              message={supplierPaymentMessage(
                { ...p, name: supplier.person || supplier.name, amount, paid },
                sender,
              )}
              title={supplier.name}
            />
          </ListLine>
        );
      }}
    </DayGroups>
  );
}
