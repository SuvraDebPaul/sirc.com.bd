// src/app/(dashboard)/admin/staff/page.tsx
import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { StaffAvatar } from "@/components/admin/profile-forms";
import { primary, successNotice } from "@/components/admin/styles";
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
    <div className="mx-auto max-w-6xl">
      <PageHeader
        section="/admin/staff"
        title="Staff"
        description="Who can sign in to the back office, and what they can do."
        actions={
          <Link href="/admin/staff/new" className={primary}>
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
        <p className={successNotice}>Account deleted.</p>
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
                <span className="flex items-center gap-3">
                  <StaffAvatar name={s.name} url={s.avatarUrl} size={36} />
                  <span className="min-w-0">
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
                      {[s.designation, s.username && `@${s.username}`, s.email]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                    {!s.designation || !s.phone || !s.signatureUrl ? (
                      <span className="block text-xs text-amber-700">
                        Profile incomplete:{" "}
                        {[
                          !s.designation && "designation",
                          !s.phone && "mobile",
                          !s.signatureUrl && "signature",
                        ]
                          .filter(Boolean)
                          .join(", ")}
                      </span>
                    ) : null}
                  </span>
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
