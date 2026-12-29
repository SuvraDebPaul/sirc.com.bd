// src/app/(dashboard)/admin/staff/page.tsx
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { StaffAvatar } from "@/components/admin/settings/profile-forms";
import { roles } from "@/components/admin/settings/staff-roles";
import {
  LineContact,
  LineGroup,
  LineStep,
  ListLine,
} from "@/components/admin/shared/lists/list-line";
import {
  ListCard,
  ListToolbar,
} from "@/components/admin/shared/lists/list-page";
import { Panel } from "@/components/admin/shared/page/panel";
import { primary, successNotice } from "@/components/admin/shared/styles";
import { listStaff, missingFromProfile } from "@/lib/admin/settings/staff";
import { formatAgo } from "@/lib/admin/shared/format";
import { plural } from "@/lib/todo/todo";

export const metadata: Metadata = { title: "Staff" };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default function StaffPage(props: Props) {
  return (
    <div className="mx-auto max-w-[88rem]">
      {/* The top bar shows the page name */}
      <h1 className="sr-only">Staff</h1>
      {/* The session (admins only) and searchParams are read inside <Suspense> */}
      <Suspense fallback={<AdminPageSkeleton cards />}>
        <StaffView {...props} />
      </Suspense>
    </div>
  );
}

async function StaffView({ searchParams }: Props) {
  const [{ me, rows }, sp] = await Promise.all([listStaff(), searchParams]);
  const now = Date.now();
  const groups = [
    { title: "Can sign in", rows: rows.filter((s) => s.isActive) },
    { title: "Switched off", rows: rows.filter((s) => !s.isActive) },
  ].filter((g) => g.rows.length);
  const waiting = groups[0].rows.filter((s) => s.mustChangePassword).length;

  return (
    <div className="space-y-5">
      {sp.deleted === "1" ? (
        <p className={successNotice}>Account deleted.</p>
      ) : null}
      <ListCard>
        <ListToolbar>
          <p className="px-3 text-sm text-muted-foreground">
            <span className="font-semibold text-foreground">
              {plural(rows.length, "account")}
            </span>
            {waiting ? `, ${waiting} waiting for a first sign-in` : null}
          </p>
          <Link href="/admin/staff/new" className={primary}>
            Add staff
          </Link>
        </ListToolbar>
        <div className="@container border-t border-border/60">
          {groups.map((g) => (
            <LineGroup key={g.title} title={g.title} count={g.rows.length}>
              {g.rows.map((s) => {
                const self = s.id === me.id;
                const missing = s.isActive ? missingFromProfile(s) : [];
                const role = s.role === "ADMIN" ? "Admin" : "Staff";
                const href = self ? "/admin/account" : `/admin/staff/${s.id}`;
                return (
                  <ListLine
                    key={s.id}
                    href={`/admin/staff/${s.id}`}
                    title={self ? `${s.name} (you)` : s.name}
                    tile={
                      <StaffAvatar name={s.name} url={s.avatarUrl} size={40} />
                    }
                    label={
                      s.isActive && s.mustChangePassword
                        ? "Hasn't signed in yet"
                        : role
                    }
                    tone={
                      !s.isActive
                        ? "gray"
                        : s.mustChangePassword
                          ? "amber"
                          : s.role === "ADMIN"
                            ? "violet"
                            : "blue"
                    }
                    detail={[
                      s.isActive && s.mustChangePassword && role,
                      s.designation,
                      s.username ?? s.email,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                    more={
                      missing.length ? (
                        <p className="mt-1 text-[13px] text-amber-800">
                          Still to add for documents: {missing.join(", ")}
                        </p>
                      ) : null
                    }
                    when={
                      s.lastLoginAt
                        ? `Signed in ${formatAgo(s.lastLoginAt, now)}`
                        : "Never signed in"
                    }
                  >
                    <LineStep
                      href={href}
                      label={self ? "Your account" : "Open"}
                      title={s.name}
                    />
                    <LineContact
                      phone={self ? null : s.phone}
                      email={self ? null : s.email}
                      message={`Hi ${s.name},`}
                      title={s.name}
                    />
                  </ListLine>
                );
              })}
            </LineGroup>
          ))}
        </div>
      </ListCard>
      <Panel title="What each role can do">
        <dl className="grid gap-x-8 gap-y-4 text-sm sm:grid-cols-2">
          {roles.map((r) => (
            <div key={r.value}>
              <dt className="font-semibold">{r.label}</dt>
              <dd className="mt-0.5 text-muted-foreground">{r.text}</dd>
            </div>
          ))}
        </dl>
      </Panel>
    </div>
  );
}
