// src/app/(dashboard)/admin/leads/page.tsx

import { FilePlus2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { primary } from "@/components/admin/styles";
import {
  EmptyState,
  hrefWith,
  PageHeader,
  Pagination,
  SearchBox,
  StatusBadge,
  StatusTabs,
  TableFrame,
} from "@/components/admin/ui";
import { formatAgo, formatDateTime, formatPhone } from "@/lib/admin/format";
import {
  leadKindName,
  leadSourceName,
  leadSources,
  leadStatuses,
  leadStatusName,
} from "@/lib/admin/labels";
import { listLeads } from "@/lib/admin/queries";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Leads" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default function LeadsPage(props: Props) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <LeadsView {...props} />
    </Suspense>
  );
}

async function LeadsView({ searchParams }: Props) {
  const sp = await searchParams;
  const q = one(sp.q)?.trim() || undefined;
  const data = await listLeads({
    status: one(sp.status),
    source: one(sp.source),
    q,
    page: one(sp.page),
  });
  const keep = { source: data.source };
  const now = Date.now();

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        section="/admin/leads"
        title="Leads"
        description="Every enquiry: from the website, and logged by hand from calls, WhatsApp, visits and referrals."
        actions={
          <Link href="/admin/leads/new" className={primary}>
            <FilePlus2 className="size-4" aria-hidden="true" />
            New lead
          </Link>
        }
      />

      <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <StatusTabs
          base="/admin/leads"
          statuses={leadStatuses}
          names={leadStatusName}
          counts={data.counts}
          current={data.status}
          q={q}
          keep={keep}
        />
        <SearchBox
          action="/admin/leads"
          q={q}
          status={data.status}
          keep={keep}
          placeholder="Reference, phone, name or company"
        />
      </div>
      <nav
        aria-label="Filter by source"
        className="-mt-1 mb-4 flex flex-wrap items-center gap-1.5 text-xs"
      >
        <span className="mr-1 font-medium text-muted-foreground">Source:</span>
        {[undefined, ...leadSources].map((s) => (
          <Link
            key={s ?? "all"}
            href={hrefWith("/admin/leads", {
              status: data.status,
              q,
              source: s,
            })}
            aria-current={s === data.source ? "page" : undefined}
            className={cn(
              "rounded-full border px-2.5 py-1 font-medium text-muted-foreground hover:bg-muted hover:text-foreground",
              s === data.source &&
                "border-primary bg-primary/10 text-primary hover:bg-primary/10 hover:text-primary",
            )}
          >
            {s ? leadSourceName[s] : "All"}
          </Link>
        ))}
      </nav>

      {data.rows.length ? (
        <TableFrame>
          <thead>
            <tr>
              <th scope="col">Lead</th>
              <th scope="col">Contact</th>
              <th scope="col">Asking about</th>
              <th scope="col">Status</th>
              <th scope="col">Received</th>
            </tr>
          </thead>
          <tbody>
            {data.rows.map((l) => {
              const more = l._count.items - l.items.length;
              const about = l.items.length
                ? l.items
                    .map((i) => `${i.quantity} × ${i.productName}`)
                    .join(", ") + (more > 0 ? ` +${more} more` : "")
                : l.service || l.categorySlug || "General enquiry";
              return (
                <tr key={l.id} className="relative">
                  <td>
                    <Link
                      href={`/admin/leads/${l.id}`}
                      className="font-mono text-[13px] font-semibold text-primary after:absolute after:inset-0 hover:underline"
                    >
                      {l.reference}
                    </Link>
                    <span className="block text-xs text-muted-foreground">
                      {leadKindName[l.kind]} · {leadSourceName[l.source]}
                    </span>
                  </td>
                  <td>
                    <span className="block font-medium">{l.name}</span>
                    <span className="block text-xs text-muted-foreground">
                      {[l.company, formatPhone(l.phone), l.city]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                    {l.assignedTo ? (
                      <span className="block text-xs text-muted-foreground">
                        Salesperson: {l.assignedTo.name}
                      </span>
                    ) : null}
                  </td>
                  <td className="max-w-xs">
                    <span className="line-clamp-2">{about}</span>
                  </td>
                  <td>
                    <StatusBadge
                      status={l.status}
                      label={leadStatusName[l.status]}
                    />
                  </td>
                  <td className="whitespace-nowrap text-muted-foreground">
                    <time
                      dateTime={l.createdAt.toISOString()}
                      title={formatDateTime(l.createdAt)}
                    >
                      {formatAgo(l.createdAt, now)}
                    </time>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </TableFrame>
      ) : (
        <EmptyState
          title={
            q || data.status || data.source ? "No leads match" : "No leads yet"
          }
          text={
            q || data.status || data.source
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
        query={{ status: data.status, q, source: data.source }}
      />
    </div>
  );
}
