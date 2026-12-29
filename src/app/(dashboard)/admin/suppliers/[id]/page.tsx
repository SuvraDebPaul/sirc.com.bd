// src/app/(dashboard)/admin/suppliers/[id]/page.tsx
// One supplier: what you owe them, their purchases and payments, contacts and bank details.

import { Banknote, Mail, PencilLine } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { DeleteSupplier } from "@/components/admin/purchases/supplier-form";
import { ActionMenu } from "@/components/admin/shared/action-menu";
import { DocTab } from "@/components/admin/shared/lists/doc-rows";
import { hrefWith } from "@/components/admin/shared/lists/list-page";
import { Pill } from "@/components/admin/shared/page/badges";
import { NotesAndHistory } from "@/components/admin/shared/page/notes-and-history";
import { Panel } from "@/components/admin/shared/page/panel";
import {
  Facts,
  HeroCall,
  HeroWhatsApp,
  heroButton,
  heroPrimary,
  RecordHero,
} from "@/components/admin/shared/page/record-hero";
import { RecordTabs } from "@/components/admin/shared/page/record-tabs";
import { successNotice } from "@/components/admin/shared/styles";
import {
  purchaseState,
  supplierState,
} from "@/lib/admin/purchases/purchase-state";
import { getSupplier } from "@/lib/admin/purchases/suppliers";
import { getActivities } from "@/lib/admin/shared/activity";
import { greeting, whatsappTo } from "@/lib/admin/shared/messages";
import { requireStaff } from "@/lib/auth/session";
import { dayOf, dhakaToday, formatDay } from "@/lib/dates";
import { formatPhone } from "@/lib/forms/phone";
import { paymentTermName } from "@/lib/invoices/terms";
import { formatMoney } from "@/lib/purchases/money";
import { UUID } from "@/lib/search-params";
import { getPaymentTerms } from "@/lib/settings";
import { plural } from "@/lib/todo/todo";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export const metadata: Metadata = { title: "Supplier" };

export default function SupplierPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton record />}>
      <SupplierView {...props} />
    </Suspense>
  );
}

async function SupplierView({ params, searchParams }: Props) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const [s, activities, staff, sp, terms] = await Promise.all([
    getSupplier(id),
    getActivities("SUPPLIER", id),
    requireStaff(),
    searchParams,
    getPaymentTerms(),
  ]);
  if (!s) notFound();
  const today = dhakaToday();
  const live = s.purchases.filter((p) => p.status !== "CANCELLED");
  const state = supplierState({ ...s, orders: live.length });
  const main = s.people[0];
  const phone = main?.phone || s.phone;
  const email = main?.email || s.email;
  const sums = (key: "owed" | "advance") =>
    s.balances
      .filter((b) => b[key] > 0)
      .map((b) => formatMoney(b[key], b.currency))
      .join(" + ");
  const owed = sums("owed");
  const advance = sums("advance");
  const payHref = `/admin/supplier-payments/new?supplier=${s.id}`;
  const buyHref = `/admin/purchases/new?supplier=${s.id}`;
  const website = s.website?.replace(/^https?:\/\//, "").replace(/\/$/, "");
  const LATEST = 10;

  return (
    <div className="mx-auto max-w-[88rem]">
      {sp.saved ? <p className={successNotice}>Supplier saved.</p> : null}
      <RecordHero
        back={{ href: "/admin/suppliers", label: "Suppliers" }}
        title={s.name}
        badge={<Pill tone={state.tone}>{state.label}</Pill>}
        description={[
          s.kind === "LOCAL" ? "Local supplier" : "Import supplier",
          s.country,
          main?.name,
          s.isActive ? null : "Switched off",
        ]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <>
            {phone ? (
              <>
                <HeroCall phone={phone} />
                <HeroWhatsApp
                  href={whatsappTo(
                    phone,
                    greeting(main?.name || s.name, staff.name),
                  )}
                />
              </>
            ) : null}
            {email ? (
              <a href={`mailto:${email}`} className={heroButton}>
                <Mail className="size-4" aria-hidden="true" />
                Email
              </a>
            ) : null}
            <Link href={`/admin/suppliers/${s.id}/edit`} className={heroButton}>
              <PencilLine className="size-4" aria-hidden="true" />
              Edit
            </Link>
            {owed ? (
              <Link href={payHref} className={heroButton}>
                <Banknote className="size-4" aria-hidden="true" />
                Pay supplier
              </Link>
            ) : null}
            <ActionMenu
              label="New"
              className={heroPrimary}
              items={[
                ...(s.isActive ? [{ href: buyHref, label: "Purchase" }] : []),
                { href: payHref, label: "Payment to them" },
                ...(advance
                  ? [
                      {
                        href: `/admin/refunds/new?supplier=${s.id}`,
                        label: "They paid the advance back",
                      },
                    ]
                  : []),
              ]}
            />
          </>
        }
        facts={[
          { label: "You owe them", value: owed || "Nothing" },
          { label: "Advance with them", value: advance || "None" },
          {
            label: "On the way",
            value: s.waiting
              ? `${plural(s.waiting, "purchase")}${s.delayed ? `, ${s.delayed} late` : ""}`
              : "Nothing",
          },
          {
            label: "Bought",
            value: live.length
              ? `${plural(live.length, "purchase")}, last ${formatDay(live[0].orderDate)}`
              : "Nothing yet",
          },
        ]}
      />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0 space-y-5">
          <RecordTabs
            label="Documents"
            start="purchases"
            tabs={[
              {
                key: "purchases",
                label: "Purchases",
                count: s.purchases.length,
                content: (
                  <DocTab
                    wide
                    empty="Nothing bought from them yet."
                    total={s.purchases.length}
                    all={hrefWith("/admin/purchases", { q: s.name })}
                    add={
                      s.isActive
                        ? { href: buyHref, label: "New purchase" }
                        : undefined
                    }
                    rows={s.purchases.slice(0, LATEST).map((p) => {
                      const due = p.dueDate ? dayOf(p.dueDate) : null;
                      const st = purchaseState(
                        {
                          ...p,
                          due,
                          expected: p.expectedDate
                            ? dayOf(p.expectedDate)
                            : null,
                        },
                        today,
                      );
                      return {
                        key: p.id,
                        href: `/admin/purchases/${p.id}`,
                        title: p.number,
                        note: [
                          formatDay(p.orderDate),
                          p.billNumber && `bill ${p.billNumber}`,
                          p.payable &&
                            p.balance > 0 &&
                            p.balance < p.total &&
                            `${formatMoney(p.balance, p.currency)} left`,
                          p.payable &&
                            p.balance > 0 &&
                            due &&
                            `pay by ${formatDay(due)}`,
                        ]
                          .filter(Boolean)
                          .join(" · "),
                        amount: formatMoney(p.total, p.currency),
                        status: <Pill tone={st.tone}>{st.label}</Pill>,
                      };
                    })}
                  />
                ),
              },
              {
                key: "payments",
                label: "Payments",
                count: s.payments.length,
                content: (
                  <DocTab
                    wide
                    empty="No payments to them yet."
                    total={s.payments.length}
                    all={hrefWith("/admin/supplier-payments", { q: s.name })}
                    add={{ href: payHref, label: "Record payment" }}
                    rows={s.payments.slice(0, LATEST).map((p) => ({
                      key: p.id,
                      href: `/admin/supplier-payments/${p.id}`,
                      title: p.number,
                      note: `${formatDay(p.date)} · ${p.mode}`,
                      amount: formatMoney(p.amount, p.currency),
                      status:
                        p.unused > 0 ? (
                          <Pill tone="amber">
                            {p.unused < p.amount
                              ? `${formatMoney(p.unused, p.currency)} advance`
                              : "Advance"}
                          </Pill>
                        ) : (
                          <Pill tone="green">Used</Pill>
                        ),
                    }))}
                  />
                ),
              },
            ]}
          />

          <Panel title="Notes and history">
            <NotesAndHistory
              subject="SUPPLIER"
              id={s.id}
              entries={activities}
            />
          </Panel>
        </div>

        <div className="min-w-0 space-y-5">
          <Panel title="Details">
            <Facts
              items={[
                {
                  label: "Phone",
                  value: s.phone ? (
                    <a href={`tel:${s.phone}`} className="hover:text-primary">
                      {formatPhone(s.phone)}
                    </a>
                  ) : null,
                },
                {
                  label: "Email",
                  value: s.email ? (
                    <a
                      href={`mailto:${s.email}`}
                      className="hover:text-primary"
                    >
                      {s.email}
                    </a>
                  ) : null,
                },
                { label: "Website", value: website },
                { label: "Invoices in", value: s.currency },
                {
                  label: "Payment terms",
                  value: paymentTermName(s.paymentTermDays, terms),
                },
                { label: "BIN / tax no.", value: s.taxId },
                {
                  label: "Address",
                  value: s.address ? (
                    <span className="whitespace-pre-line">{s.address}</span>
                  ) : null,
                },
              ]}
            />
            {s.remarks ? (
              <p className="mt-5 border-l-2 border-amber-400 pl-3 text-sm whitespace-pre-wrap">
                {s.remarks}
              </p>
            ) : null}
          </Panel>

          {s.people.length ? (
            <Panel title="Contact persons">
              <ul className="-my-3 divide-y divide-border/60 text-sm">
                {s.people.map((p, i) => (
                  // biome-ignore lint/suspicious/noArrayIndexKey: positional list
                  <li key={i} className="py-3">
                    <p className="font-semibold">{p.name}</p>
                    {p.designation ? (
                      <p className="text-[13px] text-muted-foreground">
                        {p.designation}
                      </p>
                    ) : null}
                    {p.phone ? (
                      <a
                        href={`tel:${p.phone}`}
                        className="mt-0.5 block tabular-nums hover:text-primary hover:underline"
                      >
                        {formatPhone(p.phone)}
                      </a>
                    ) : null}
                    {p.email ? (
                      <a
                        href={`mailto:${p.email}`}
                        className="mt-0.5 block break-words hover:text-primary hover:underline"
                      >
                        {p.email}
                      </a>
                    ) : null}
                  </li>
                ))}
              </ul>
            </Panel>
          ) : null}

          {s.bankDetails ? (
            <Panel title="Their bank details" description="For paying them.">
              <p className="text-sm break-words whitespace-pre-line">
                {s.bankDetails}
              </p>
            </Panel>
          ) : null}

          {staff.role === "ADMIN" &&
          !s.purchases.length &&
          !s.payments.length ? (
            <Panel title="More">
              <DeleteSupplier id={s.id} name={s.name} />
              <p className="mt-3 text-xs text-muted-foreground">
                Possible while nothing has been bought from them. After that,
                switch them off under Edit.
              </p>
            </Panel>
          ) : null}
        </div>
      </div>
    </div>
  );
}
