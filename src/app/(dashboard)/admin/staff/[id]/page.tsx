// src/app/(dashboard)/admin/staff/[id]/page.tsx
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import {
  AvatarEditor,
  ProfileDetailsForm,
  SignatureEditor,
  StaffAvatar,
} from "@/components/admin/profile-forms";
import {
  StaffAccessTools,
  StaffDetailsForm,
  StaffSecurityTools,
} from "@/components/admin/staff-forms";
import { Timeline } from "@/components/admin/timeline";
import { PageHeader, Panel, Pill } from "@/components/admin/ui";
import { formatAgo, formatDateTime } from "@/lib/admin/format";
import { getActivities } from "@/lib/admin/queries";
import { describeDevice, getStaffMember } from "@/lib/admin/staff";
import { signInName } from "@/lib/auth/identity";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Staff account" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function StaffMemberPage(props: Props) {
  // Session and params are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton />}>
      <StaffMemberView {...props} />
    </Suspense>
  );
}

async function StaffMemberView({ params }: Props) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const found = await getStaffMember(id);
  if (!found) notFound();
  const { me, staff } = found;
  const self = staff.id === me.id;
  const activities = await getActivities("STAFF", staff.id);
  const now = Date.now();

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <PageHeader
        section="/admin/staff/x"
        back={{ href: "/admin/staff", label: "Staff" }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            <StaffAvatar name={staff.name} url={staff.avatarUrl} size={40} />
            {staff.name}
            <Pill tone={staff.role === "ADMIN" ? "violet" : "blue"}>
              {staff.role === "ADMIN" ? "Admin" : "Staff"}
            </Pill>
            {!staff.isActive ? (
              <Pill tone="gray">Deactivated</Pill>
            ) : staff.mustChangePassword ? (
              <Pill tone="amber">Waiting for first sign-in</Pill>
            ) : null}
          </span>
        }
        description={`Added ${formatDateTime(staff.createdAt)} · last sign-in ${staff.lastLoginAt ? formatAgo(staff.lastLoginAt, now) : "never"}`}
      />

      <div className="grid gap-6 lg:grid-cols-3 lg:items-start">
        <div className="space-y-6 lg:col-span-2">
          <Panel
            title="Profile"
            description="Printed in the signature block of the quotations, invoices and receipts they sign."
          >
            <div
              className="space-y-6"
              key={`p-${staff.updatedAt.toISOString()}`}
            >
              <AvatarEditor staff={staff} />
              <div className="border-t pt-6">
                <ProfileDetailsForm staff={staff} />
              </div>
            </div>
          </Panel>

          <Panel title="Signature">
            <SignatureEditor staff={staff} />
          </Panel>

          <Panel title="Sign-in and role">
            <StaffDetailsForm
              key={staff.updatedAt.toISOString()}
              staff={{
                id: staff.id,
                name: staff.name,
                username: staff.username,
                email: staff.email,
                designation: staff.designation,
                phone: staff.phone,
                role: staff.role,
              }}
              self={self}
            />
          </Panel>

          <Panel title="History">
            {activities.length ? (
              <Timeline entries={activities} />
            ) : (
              <p className="text-sm text-muted-foreground">
                No changes recorded yet.
              </p>
            )}
          </Panel>
        </div>

        <div className="space-y-6 lg:sticky lg:top-24">
          {self ? (
            <Panel title="Your own account">
              <p className="text-sm leading-relaxed text-muted-foreground">
                Change your password on{" "}
                <Link
                  href="/admin/account"
                  className="font-medium text-primary hover:underline"
                >
                  Your account
                </Link>
                . Another admin has to change your role or switch the account
                off.
              </p>
            </Panel>
          ) : (
            <>
              <Panel title="Password and devices">
                <div className="space-y-4">
                  {staff.sessions.length ? (
                    <ul className="divide-y rounded-lg border text-sm">
                      {staff.sessions.map((s) => (
                        <li
                          key={s.id}
                          className="flex flex-wrap justify-between gap-2 px-3 py-2"
                        >
                          <span>{describeDevice(s.userAgent)}</span>
                          <span className="text-muted-foreground">
                            signed in{" "}
                            <time
                              dateTime={s.createdAt.toISOString()}
                              title={formatDateTime(s.createdAt)}
                            >
                              {formatAgo(s.createdAt, now)}
                            </time>
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Not signed in on any device.
                    </p>
                  )}
                  <StaffSecurityTools
                    id={staff.id}
                    name={staff.name}
                    signIn={signInName(staff)}
                    sessions={staff.sessions.length}
                  />
                </div>
              </Panel>

              <Panel title="Access">
                <div className="space-y-3">
                  <p className="text-sm text-muted-foreground">
                    {staff.isActive
                      ? "Deactivating signs them out at once and stops them signing in. Their name stays on everything they did."
                      : "This account can't sign in. Reactivate it to let them back in (with their old password)."}
                    {staff._count.activities
                      ? ""
                      : " This account has no recorded work yet, so it can also be deleted."}
                  </p>
                  <StaffAccessTools
                    id={staff.id}
                    name={staff.name}
                    active={staff.isActive}
                    canDelete={staff._count.activities === 0}
                  />
                </div>
              </Panel>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
