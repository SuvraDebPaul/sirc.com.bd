// src/app/(dashboard)/admin/account/page.tsx
// Your own account: profile (picture, details, signature printed on documents), password
// and signed-in devices. Anyone signed in on a temporary password is sent here first and
// only sees the password form until they've chosen one.
import type { Metadata } from "next";
import { Suspense } from "react";
import { Notice } from "@/components/admin/accounts/report-parts";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { DeviceList } from "@/components/admin/settings/device-list";
import {
  AvatarEditor,
  ProfileDetailsForm,
  SignatureEditor,
  StaffAvatar,
} from "@/components/admin/settings/profile-forms";
import {
  ChangePasswordForm,
  SignOutOtherDevices,
} from "@/components/admin/settings/staff-forms";
import { Pill } from "@/components/admin/shared/page/badges";
import { Panel } from "@/components/admin/shared/page/panel";
import { RecordHero } from "@/components/admin/shared/page/record-hero";
import { getOwnAccount, missingFromProfile } from "@/lib/admin/settings/staff";

export const metadata: Metadata = { title: "Your account" };

export default function AccountPage() {
  // The session is read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton record />}>
      <AccountView />
    </Suspense>
  );
}

async function AccountView() {
  const { me, profile, devices } = await getOwnAccount();

  if (me.mustChangePassword)
    return (
      <div className="mx-auto max-w-lg sm:pt-8">
        <h1 className="font-heading text-2xl font-semibold tracking-tight">
          Welcome, {me.name}
        </h1>
        <p className="mt-1 mb-5 text-sm text-muted-foreground">
          You signed in with a temporary password. Choose your own to continue.
        </p>
        <Panel title="Choose your password">
          <ChangePasswordForm forced />
        </Panel>
      </div>
    );

  const missing = missingFromProfile(profile);
  const list =
    missing.length > 1
      ? `${missing.slice(0, -1).join(", ")} and ${missing.at(-1)}`
      : missing[0];

  return (
    <div className="mx-auto max-w-[88rem]">
      <RecordHero
        title={profile.name}
        tile={
          <StaffAvatar
            name={profile.name}
            url={profile.avatarUrl}
            size={56}
            className="bg-white/12 text-white"
          />
        }
        badge={
          <Pill tone={me.role === "ADMIN" ? "violet" : "blue"}>
            {me.role === "ADMIN" ? "Admin" : "Staff"}
          </Pill>
        }
        description={profile.designation ?? "No designation yet"}
        actions={null}
        facts={[
          { label: "Username", value: me.username ?? "None" },
          { label: "Sign-in email", value: me.email ?? "None" },
          { label: "Mobile", value: profile.phone ?? "Not added" },
          {
            label: "Signature",
            value: !profile.signatureUrl
              ? "Not added"
              : profile.signOnDocuments
                ? "On your documents"
                : "Not printed",
          },
        ]}
      />
      {list ? (
        <div className="mb-5">
          <Notice>
            Add your {list}, so the documents you sign print a complete
            signature.
          </Notice>
        </div>
      ) : null}

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <Panel
          title="Profile"
          description="Printed under the quotations, invoices and receipts you sign."
        >
          <div className="space-y-6">
            <AvatarEditor staff={profile} />
            <ProfileDetailsForm staff={profile} />
          </div>
        </Panel>
        <div className="min-w-0 space-y-5">
          <Panel title="Signature">
            <SignatureEditor staff={profile} />
          </Panel>
          <Panel title="Password">
            <ChangePasswordForm forced={false} />
          </Panel>
          <Panel title="Signed in on">
            <div className="space-y-5">
              <DeviceList devices={devices} now={Date.now()} />
              {devices.some((d) => !d.current) ? <SignOutOtherDevices /> : null}
            </div>
          </Panel>
          {me.role === "ADMIN" ? null : (
            <p className="px-1 text-[13px] text-muted-foreground">
              An admin can change your username, sign-in email and role.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
