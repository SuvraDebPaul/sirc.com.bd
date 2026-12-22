// src/app/(dashboard)/admin/customers/page.tsx
// Everyone who has ordered, asked for a price or been added by staff, newest activity first,
// with tabs for follow-ups that are due.

import { BellRing, Contact } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { NewCustomerButton } from "@/components/admin/customer-forms";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import {
  EmptyState,
  PageHeader,
  Pagination,
  SearchBox,
  StatusTabs,
  TableFrame,
} from "@/components/admin/ui";
import { customerViews, listCustomers } from "@/lib/admin/customers";
import { followUpStatus } from "@/lib/admin/follow-up";
import { formatAgo, formatDateTime, formatPhone } from "@/lib/admin/format";
import { formatPrice } from "@/lib/catalog/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Customers" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

const viewNames = { due: "Follow up today", scheduled: "Follow up later" };

export default function CustomersPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <CustomersView {...props} />
    </Suspense>
  );
}

async function CustomersView({ searchParams }: Props) {
  const sp = await searchParams;
  const q = one(sp.q)?.trim() || undefined;
  const data = await listCustomers({
    view: one(sp.status),
    q,
    page: one(sp.page),
  });
  const now = new Date();

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        section="/admin/customers"
        title="Customers"
        description="Everyone who has ordered or asked for a price, matched by phone number."
        actions={<NewCustomerButton />}
      />

      <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <StatusTabs
          base="/admin/customers"
          statuses={customerViews}
          names={viewNames}
          counts={{ due: data.counts.due, scheduled: data.counts.scheduled }}
          allCount={data.counts.all}
          current={data.view}
          q={q}
        />
        <SearchBox
          action="/admin/customers"
          q={q}
          status={data.view}
          placeholder="Name, company, phone or email"
        />
      </div>

      {data.rows.length ? (
        <TableFrame>
          <thead>
            <tr>
              <th scope="col">Customer</th>
              <th scope="col">Phone</th>
              <th scope="col" className="text-right">
                Orders
              </th>
              <th scope="col" className="text-right">
                Bought
              </th>
              <th scope="col">Follow-up</th>
              <th scope="col">Last contact</th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((c) => {
              const follow = c.followUpAt
                ? followUpStatus(c.followUpAt, now)
                : null;
              const asks = c._count.quoteRequests + c._count.quotations;
              return (
                <tr key={c.id} className="relative">
                  <td>
                    <Link
                      href={`/admin/customers/${c.id}`}
                      className="font-medium after:absolute after:inset-0 hover:text-primary hover:underline"
                    >
                      {c.company || c.name}
                    </Link>
                    <span className="block text-xs text-muted-foreground">
                      {[c.company ? c.name : null, c.city]
                        .filter(Boolean)
                        .join(" · ") || " "}
                    </span>
                  </td>
                  <td className="whitespace-nowrap tabular-nums">
                    {formatPhone(c.phone)}
                  </td>
                  <td className="text-right tabular-nums">
                    {c._count.orders}
                    {asks ? (
                      <span className="block text-xs text-muted-foreground">
                        {asks} {asks === 1 ? "quote" : "quotes"}
                      </span>
                    ) : null}
                  </td>
                  <td className="text-right whitespace-nowrap tabular-nums">
                    {c.spent ? formatPrice(c.spent) : "—"}
                  </td>
                  <td className="max-w-56">
                    {follow ? (
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 text-sm font-medium",
                          follow.overdue
                            ? "text-red-700"
                            : follow.due
                              ? "text-amber-800"
                              : "text-muted-foreground",
                        )}
                      >
                        <BellRing className="size-3.5" aria-hidden="true" />
                        {follow.label}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                    {c.followUpNote ? (
                      <span className="block truncate text-xs text-muted-foreground">
                        {c.followUpNote}
                      </span>
                    ) : null}
                  </td>
                  <td className="whitespace-nowrap text-muted-foreground">
                    <time
                      dateTime={c.lastSeenAt.toISOString()}
                      title={formatDateTime(c.lastSeenAt)}
                    >
                      {formatAgo(c.lastSeenAt, now.getTime())}
                    </time>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </TableFrame>
      ) : (
        <EmptyState
          icon={Contact}
          title={q || data.view ? "No customers match" : "No customers yet"}
          text={
            q
              ? "Try another name, company or number."
              : data.view === "due"
                ? "Nobody to follow up today."
                : data.view
                  ? "No follow-ups planned."
                  : "Customers appear here when they order or ask for a quotation."
          }
        />
      )}

      <Pagination
        base="/admin/customers"
        page={data.page}
        pages={data.pages}
        total={data.total}
        query={{ status: data.view, q }}
      />
    </div>
  );
}
