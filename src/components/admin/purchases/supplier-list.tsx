// src/components/admin/purchases/supplier-list.tsx
// The cards and lines of the suppliers page. They only draw what they're given.

import {
  FigureAlert,
  FigureLink,
  FigureRow,
  SplitCard,
} from "@/components/admin/shared/lists/figure-cards";
import {
  LineContact,
  LineGroup,
  LineStep,
  ListLine,
} from "@/components/admin/shared/lists/list-line";
import { supplierState } from "@/lib/admin/purchases/purchase-state";
import type {
  getSupplierFigures,
  listSuppliers,
  SupplierShow,
} from "@/lib/admin/purchases/suppliers";
import { greeting } from "@/lib/admin/shared/messages";
import { formatPrice } from "@/lib/catalog/format";
import { formatDay } from "@/lib/dates";
import { formatPhone } from "@/lib/forms/phone";
import { formatMoney } from "@/lib/purchases/money";
import { plural } from "@/lib/todo/todo";

export function SupplierFigures({
  f,
  show,
}: {
  f: Awaited<ReturnType<typeof getSupplierFigures>>;
  /** What the list is showing. */
  show?: SupplierShow;
}) {
  // Money for admins, a count for everyone else
  const figure = (s: { count: number; taka: number | null }) =>
    s.taka === null ? s.count : formatPrice(s.taka);
  const note = (s: { count: number; taka: number | null }) =>
    s.taka === null ? null : <span>{plural(s.count, "supplier")}</span>;
  const { local, import: abroad, off } = f.counts;
  return (
    <FigureRow>
      <SplitCard
        label="Suppliers"
        count={local + abroad}
        what={off ? `in use, ${off} switched off` : "in use"}
        parts={[
          { n: local, text: "in Bangladesh", colour: "bg-white/55" },
          { n: abroad, text: "abroad", colour: "bg-[#f47230]" },
        ]}
      />
      <FigureLink
        href="/admin/suppliers?show=owed"
        current={show === "owed"}
        label="You owe them"
        value={figure(f.owed)}
        empty={!f.owed.count}
      >
        {f.owed.count ? (
          <>
            {note(f.owed)}
            {f.late ? (
              <FigureAlert>{plural(f.late, "bill")} overdue</FigureAlert>
            ) : (
              <span>None overdue</span>
            )}
          </>
        ) : (
          "Nothing to pay"
        )}
      </FigureLink>
      <FigureLink
        href="/admin/suppliers?show=waiting"
        current={show === "waiting"}
        label="Goods on the way"
        value={f.waiting.purchases}
        empty={!f.waiting.purchases}
      >
        {f.waiting.purchases ? (
          <>
            <span>from {plural(f.waiting.suppliers, "supplier")}</span>
            {f.waiting.delayed ? (
              <FigureAlert>{f.waiting.delayed} late</FigureAlert>
            ) : null}
          </>
        ) : (
          "Nothing on order"
        )}
      </FigureLink>
      <FigureLink
        href="/admin/suppliers?show=advance"
        current={show === "advance"}
        label="Advance with them"
        value={figure(f.advance)}
        empty={!f.advance.count}
      >
        {f.advance.count
          ? (note(f.advance) ?? "Paid, not used on a purchase yet")
          : "No money paid ahead"}
      </FigureLink>
    </FigureRow>
  );
}

type Supplier = Awaited<ReturnType<typeof listSuppliers>>["rows"][number];

function step(s: Supplier) {
  if (s.balances.some((b) => b.owed > 0))
    return {
      href: `/admin/supplier-payments/new?supplier=${s.id}`,
      label: "Pay supplier",
    };
  if (s.isActive)
    return {
      href: `/admin/purchases/new?supplier=${s.id}`,
      label: "New purchase",
    };
  return { href: `/admin/suppliers/${s.id}`, label: "Open supplier" };
}

/** By name, those switched off after the rest. */
export function SupplierLines({
  rows,
  sender,
}: {
  rows: Supplier[];
  /** Who the WhatsApp messages say they're from. */
  sender: string;
}) {
  const groups = [
    { title: "By name", rows: rows.filter((s) => s.isActive) },
    { title: "Switched off", rows: rows.filter((s) => !s.isActive) },
  ];
  return (
    <div className="@container border-t border-border/60">
      {groups.map((g) =>
        g.rows.length ? (
          <LineGroup key={g.title} title={g.title}>
            {g.rows.map((s) => (
              <SupplierLine key={s.id} s={s} sender={sender} />
            ))}
          </LineGroup>
        ) : null,
      )}
    </div>
  );
}

function SupplierLine({ s, sender }: { s: Supplier; sender: string }) {
  const phone = s.main?.phone || s.phone;
  const email = s.main?.email || s.email;
  const owed = s.balances.filter((b) => b.owed > 0);
  const advance = s.balances.filter((b) => b.advance > 0);
  const open = owed.length
    ? owed.map((b) => formatMoney(b.owed, b.currency))
    : advance.map((b) => formatMoney(b.advance, b.currency));
  return (
    <ListLine
      href={`/admin/suppliers/${s.id}`}
      title={s.name}
      {...supplierState(s)}
      detail={[
        s.country || (s.kind === "LOCAL" ? "Bangladesh" : "Abroad"),
        s.main?.name,
        phone ? formatPhone(phone) : email,
        s.waiting &&
          `${plural(s.waiting, "purchase")} on the way${s.delayed ? `, ${s.delayed} late` : ""}`,
      ]
        .filter(Boolean)
        .join(" · ")}
      about={
        s.last?.what
          ? `Last bought ${s.last.what}${s.last.more ? ` and ${s.last.more} more` : ""}, ${formatDay(s.last.on)}`
          : null
      }
      amount={open.length ? open.join(" + ") : null}
      when={s.orders ? plural(s.orders, "purchase") : null}
    >
      <LineStep {...step(s)} title={s.name} />
      <LineContact
        phone={phone}
        email={email}
        message={greeting(s.main?.name || s.name, sender)}
        title={s.name}
      />
    </ListLine>
  );
}
