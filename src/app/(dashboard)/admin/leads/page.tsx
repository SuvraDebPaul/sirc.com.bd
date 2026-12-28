// src/app/(dashboard)/admin/leads/page.tsx
// Leads: how many are open and how they end, then every enquiry, newest first.
import { FilePlus2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FilterMenu } from "@/components/admin/filter-menu";
import { LeadFigures, LeadLines } from "@/components/admin/lead-list";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { primary } from "@/components/admin/styles";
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
  leadSourceName,
  leadSources,
  leadStatuses,
  leadStatusName,
} from "@/lib/admin/labels";
import { getLeadFigures, listLeads } from "@/lib/admin/queries";
import { dhakaToday } from "@/lib/quotations/dates";

export const metadata: Metadata = { title: "Leads" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default function LeadsPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton cards />}>
      <LeadsView {...props} />
    </Suspense>
  );
}

async function LeadsView({ searchParams }: Props) {
  const sp = await searchParams;
  const q = one(sp.q)?.trim() || undefined;
  const [figures, data] = await Promise.all([
    getLeadFigures(),
    listLeads({
      status: one(sp.status),
      source: one(sp.source),
      q,
      page: one(sp.page),
    }),
  ]);
  const { status, source } = data;
  const filtered = Boolean(q || status || source);
  const today = dhakaToday();

  return (
    <div className="mx-auto max-w-[88rem]">
      {/* The top bar shows the page name */}
      <h1 className="sr-only">Leads</h1>
      <LeadFigures f={figures} status={status} today={today} />

      <ListCard>
        <ListToolbar>
          <StatusTabs
            base="/admin/leads"
            statuses={leadStatuses}
            names={leadStatusName}
            counts={data.counts}
            current={status}
            q={q}
            keep={{ source }}
          />
          <div className="flex grow flex-wrap items-center justify-end gap-2">
            <SearchBox
              action="/admin/leads"
              q={q}
              status={status}
              keep={{ source }}
              placeholder="Reference, phone, name or company"
            />
            <FilterMenu
              label="Any source"
              options={[undefined, ...leadSources].map((s) => ({
                label: s ? leadSourceName[s] : "Any source",
                href: hrefWith("/admin/leads", { status, q, source: s }),
                current: s === source,
              }))}
            />
            <Link href="/admin/leads/new" className={primary}>
              <FilePlus2 className="size-4" aria-hidden="true" />
              New lead
            </Link>
          </div>
        </ListToolbar>

        {data.rows.length ? (
          <LeadLines
            leads={data.rows}
            today={today}
            now={Date.now()}
            sender={figures.staff.name}
          />
        ) : (
          <EmptyState
            title={filtered ? "No leads match" : "No leads yet"}
            text={
              filtered
                ? "Try another search, status or source."
                : "Quotation requests from the website appear here. Log calls, WhatsApp messages and visits with “New lead”."
            }
          />
        )}

        <Pagination
          base="/admin/leads"
          page={data.page}
          pages={data.pages}
          total={data.total}
          query={{ status, q, source }}
        />
      </ListCard>
    </div>
  );
}
