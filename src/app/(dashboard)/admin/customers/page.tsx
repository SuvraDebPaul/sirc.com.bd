// src/app/(dashboard)/admin/customers/page.tsx
// Customers: who to call back, who owes money and who has gone quiet, then everyone, the
// latest to be in touch first.
import type { Metadata } from "next";
import { Suspense } from "react";
import { NewCustomerButton } from "@/components/admin/customer-forms";
import {
  CustomerFigures,
  CustomerLines,
} from "@/components/admin/customer-list";
import { FilterMenu } from "@/components/admin/filter-menu";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import {
  EmptyState,
  hrefWith,
  ListCard,
  ListToolbar,
  Pagination,
  SearchBox,
  StatusTabs,
} from "@/components/admin/ui";
import {
  customerShowName,
  customerShows,
  customerViews,
  getCustomerFigures,
  listCustomers,
} from "@/lib/admin/customers";
import { dhakaToday } from "@/lib/quotations/dates";

export const metadata: Metadata = { title: "Customers" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

const viewNames = { due: "Follow up today", scheduled: "Follow up later" };

export default function CustomersPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton cards />}>
      <CustomersView {...props} />
    </Suspense>
  );
}

async function CustomersView({ searchParams }: Props) {
  const sp = await searchParams;
  const q = one(sp.q)?.trim() || undefined;
  const [figures, data] = await Promise.all([
    getCustomerFigures(),
    listCustomers({
      view: one(sp.status),
      show: one(sp.show),
      q,
      page: one(sp.page),
    }),
  ]);
  const { view, show } = data;

  return (
    <div className="mx-auto max-w-[88rem]">
      {/* The top bar shows the page name */}
      <h1 className="sr-only">Customers</h1>
      <CustomerFigures f={figures} view={view} show={show} />

      <ListCard>
        <ListToolbar>
          <StatusTabs
            base="/admin/customers"
            label="Filter by follow-up"
            statuses={customerViews}
            names={viewNames}
            counts={{ due: data.counts.due, scheduled: data.counts.scheduled }}
            allCount={data.counts.all}
            current={view}
            q={q}
            keep={{ show }}
          />
          <div className="flex grow flex-wrap items-center justify-end gap-2">
            <SearchBox
              action="/admin/customers"
              q={q}
              status={view}
              keep={{ show }}
              placeholder="Name, company, phone or email"
            />
            <FilterMenu
              label="Everyone"
              options={[undefined, ...customerShows].map((s) => ({
                label: s ? customerShowName[s] : "Everyone",
                href: hrefWith("/admin/customers", {
                  status: view,
                  q,
                  show: s,
                }),
                current: s === show,
              }))}
            />
            <NewCustomerButton />
          </div>
        </ListToolbar>

        {data.rows.length ? (
          <CustomerLines
            rows={data.rows}
            view={view}
            today={dhakaToday()}
            now={Date.now()}
            sender={figures.staff.name}
          />
        ) : (
          <EmptyState
            title={
              q || view || show ? "No customers match" : "No customers yet"
            }
            text={
              q || show
                ? "Try another name, company, number or filter."
                : view === "due"
                  ? "Nobody to follow up today."
                  : view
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
          query={{ status: view, q, show }}
        />
      </ListCard>
    </div>
  );
}
