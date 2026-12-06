// src/app/(dashboard)/admin/staff/page.tsx
import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { PageHeader, Pill, TableFrame } from "@/components/admin/ui";
import { formatAgo, formatDateTime } from "@/lib/admin/format";
import { listStaff } from "@/lib/admin/staff";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Staff" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function StaffPage(props: Props) {
  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title="Staff"
        description="Who can sign in to the back office, and what they can do."
        actions={
          <Link
            href="/admin/staff/new"
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="size-4" aria-hidden="true" />
            Add staff
          </Link>
        }
      />
      {/* The session (admins only) and searchParams are read inside <Suspense> */}
      <Suspense fallback={<AdminPageSkeleton />}>
        <StaffView {...props} />
      </Suspense>
    </div>
  );
}

async function StaffView({ searchParams }: Props) {
  const [{ me, rows }, sp] = await Promise.all([listStaff(), searchParams]);
  const now = Date.now();

  return (
    <>
      {sp.deleted === "1" ? (
        <p className="mb-4 rounded-lg border border-emerald-600/20 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          Account deleted.
        </p>
      ) : null}
      <TableFrame>
        <thead>
          <tr>
            <th scope="col">Name</th>
            <th scope="col">Role</th>
            <th scope="col">Status</th>
            <th scope="col">Last sign-in</th>
            <th scope="col" className="text-right">
              Signed in on
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => (
            <tr
              key={s.id}
              className={cn("relative", !s.isActive && "text-muted-foreground")}
            >
              <td>
                <Link
                  href={`/admin/staff/${s.id}`}
                  className="font-medium after:absolute after:inset-0 hover:text-primary"
                >
                  {s.name}
                </Link>
                {s.id === me.id ? (
                  <span className="ml-2 text-xs text-muted-foreground">
                    (you)
                  </span>
                ) : null}
                <span className="block text-xs text-muted-foreground">
                  {[s.username && `@${s.username}`, s.email]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </td>
              <td>
                <Pill tone={s.role === "ADMIN" ? "violet" : "blue"}>
                  {s.role === "ADMIN" ? "Admin" : "Staff"}
                </Pill>
              </td>
              <td>
                {!s.isActive ? (
                  <Pill tone="gray">Deactivated</Pill>
                ) : s.mustChangePassword ? (
                  <Pill tone="amber">Waiting for first sign-in</Pill>
                ) : (
                  <Pill tone="green">Active</Pill>
                )}
              </td>
              <td className="whitespace-nowrap">
                {s.lastLoginAt ? (
                  <time
                    dateTime={s.lastLoginAt.toISOString()}
                    title={formatDateTime(s.lastLoginAt)}
                  >
                    {formatAgo(s.lastLoginAt, now)}
                  </time>
                ) : (
                  <span className="text-muted-foreground">Never</span>
                )}
              </td>
              <td className="text-right tabular-nums">
                {s._count.sessions
                  ? `${s._count.sessions} device${s._count.sessions === 1 ? "" : "s"}`
                  : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </TableFrame>
    </>
  );
}
