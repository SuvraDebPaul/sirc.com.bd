// src/app/(dashboard)/admin/staff/[id]/page.tsx

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { DeviceList } from "@/components/admin/settings/device-list";
import {
  AvatarEditor,
  ProfileDetailsForm,
  SignatureEditor,
  StaffAvatar,
} from "@/components/admin/settings/profile-forms";
import {
  StaffSignInForm,
  StaffTools,
} from "@/components/admin/settings/staff-forms";
import { Pill } from "@/components/admin/shared/page/badges";
import { Panel } from "@/components/admin/shared/page/panel";
import {
  heroPrimary,
  RecordHero,
} from "@/components/admin/shared/page/record-hero";
import { Timeline } from "@/components/admin/shared/page/timeline";
import { getStaffMember } from "@/lib/admin/settings/staff";
import { getActivities } from "@/lib/admin/shared/activity";
import { formatAgo } from "@/lib/admin/shared/format";
import { signInName } from "@/lib/auth/identity";
import { formatDhakaDay } from "@/lib/dates";
import { UUID } from "@/lib/search-params";
import { plural } from "@/lib/todo/todo";

type Props = { params: Promise<{ id: string }> };

export const metadata: Metadata = { title: "Staff account" };

export default function StaffMemberPage(props: Props) {
  // Session and params are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton record />}>
      <StaffMemberView {...props} />
    </Suspense>
  );
}

async function StaffMemberView({ params }: Props) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const [found, activities] = await Promise.all([
    getStaffMember(id),
    getActivities("STAFF", id),
  ]);
  if (!found) notFound();
  const { me, staff } = found;
  const self = staff.id === me.id;
  const now = Date.now();
  const devices = staff.sessions.length;

  return (
    <div className="mx-auto max-w-[88rem]">
      <RecordHero
        back={{ href: "/admin/staff", label: "Staff" }}
        title={staff.name}
        tile={
          <StaffAvatar
            name={staff.name}
            url={staff.avatarUrl}
            size={56}
            className="bg-white/12 text-white"
          />
        }
        badge={
          !staff.isActive ? (
            <Pill tone="gray">Switched off</Pill>
          ) : staff.mustChangePassword ? (
            <Pill tone="amber">Hasn&apos;t signed in yet</Pill>
          ) : (
            <Pill tone="green">Can sign in</Pill>
          )
        }
        description={staff.designation ?? "No designation yet"}
        actions={
          self ? (
            <Link href="/admin/account" className={heroPrimary}>
              Your account
            </Link>
          ) : (
            <StaffTools
              id={staff.id}
              name={staff.name}
              signIn={signInName(staff)}
              sessions={devices}
              active={staff.isActive}
              canDelete={staff._count.activities === 0}
            />
          )
        }
        facts={[
          { label: "Role", value: staff.role === "ADMIN" ? "Admin" : "Staff" },
          { label: "Signs in as", value: signInName(staff) },
          {
            label: "Last sign-in",
            value: staff.lastLoginAt
              ? formatAgo(staff.lastLoginAt, now)
              : "Never",
          },
          { label: "Account since", value: formatDhakaDay(staff.createdAt) },
        ]}
      />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="min-w-0 space-y-5">
          <Panel
            title="Profile"
            description="Printed under the documents they sign."
          >
            <div className="space-y-6">
              <AvatarEditor staff={staff} />
              <ProfileDetailsForm staff={staff} />
            </div>
          </Panel>
          <Panel title="Sign-in and role">
            <StaffSignInForm
              staff={{
                id: staff.id,
                username: staff.username,
                email: staff.email,
                role: staff.role,
              }}
              self={self}
            />
          </Panel>
        </div>

        <div className="min-w-0 space-y-5">
          <Panel title="Signature">
            <SignatureEditor staff={staff} />
          </Panel>
          <Panel
            title="Signed in on"
            description={devices ? plural(devices, "device") : undefined}
          >
            {devices ? (
              <DeviceList devices={staff.sessions} now={now} />
            ) : (
              <p className="text-sm text-muted-foreground">
                No device at the moment.
              </p>
            )}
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
      </div>
    </div>
  );
}
