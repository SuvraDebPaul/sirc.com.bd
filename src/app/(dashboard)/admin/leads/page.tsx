// src/app/(dashboard)/admin/leads/page.tsx

import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import {
  EmptyState,
  PageHeader,
  Pagination,
  SearchBox,
  StatusBadge,
  StatusTabs,
  TableFrame,
} from "@/components/admin/ui";
import { formatAgo, formatDateTime, formatPhone } from "@/lib/admin/format";
import { leadKindName, leadStatuses, leadStatusName } from "@/lib/admin/labels";
import { listLeads } from "@/lib/admin/queries";

export const metadata: Metadata = { title: "Quote requests" };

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
    q,
    page: one(sp.page),
  });
  const now = Date.now();

  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        section="/admin/leads"
        title="Quote requests"
        description="Quotation and contact requests from the website."
      />

      <div className="mb-4 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <StatusTabs
          base="/admin/leads"
          statuses={leadStatuses}
          names={leadStatusName}
          counts={data.counts}
          current={data.status}
          q={q}
        />
        <SearchBox
          action="/admin/leads"
          q={q}
          status={data.status}
          placeholder="Reference, phone, name or company"
        />
      </div>

      {data.rows.length ? (
        <TableFrame>
          <thead>
            <tr>
              <th scope="col">Request</th>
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
                      {leadKindName[l.kind]}
                    </span>
                  </td>
                  <td>
                    <span className="block font-medium">{l.name}</span>
                    <span className="block text-xs text-muted-foreground">
                      {[l.company, formatPhone(l.phone), l.city]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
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
            q || data.status ? "No requests match" : "No quote requests yet"
          }
          text={
            q || data.status
              ? "Try another search or status."
              : "Requests from the quote and contact forms will appear here."
          }
        />
      )}

      <Pagination
        base="/admin/leads"
        page={data.page}
        pages={data.pages}
        total={data.total}
        query={{ status: data.status, q }}
      />
    </div>
  );
}
