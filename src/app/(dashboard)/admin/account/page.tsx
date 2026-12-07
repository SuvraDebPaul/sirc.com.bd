// src/app/(dashboard)/admin/account/page.tsx
// Your own account: change your password and sign out other devices. Anyone signed in on
// a temporary password is sent here first.
import { IdCard, KeyRound, MonitorSmartphone } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import {
  ChangePasswordForm,
  SignOutOtherDevicesButton,
} from "@/components/admin/staff-forms";
import { DetailList, PageHeader, Panel } from "@/components/admin/ui";
import { getOwnAccount } from "@/lib/admin/staff";

export const metadata: Metadata = { title: "Your account" };

export default function AccountPage() {
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader section="/admin/account" title="Your account" />
      {/* The session is read inside <Suspense> so navigation stays instant */}
      <Suspense fallback={<AdminPageSkeleton />}>
        <AccountView />
      </Suspense>
    </div>
  );
}

async function AccountView() {
  const { me, otherSessions } = await getOwnAccount();
  const forced = me.mustChangePassword;

  return (
    <div className="space-y-6">
      {forced ? (
        <p className="rounded-lg border border-amber-600/30 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <span className="font-medium">Welcome, {me.name.split(" ")[0]}.</span>{" "}
          You signed in with a temporary password. Choose your own password to
          continue.
        </p>
      ) : null}
      <div className="grid gap-6 lg:grid-cols-3 lg:items-start">
        <Panel
          title={forced ? "Choose your password" : "Change password"}
          icon={KeyRound}
          className="lg:col-span-2"
        >
          <ChangePasswordForm forced={forced} />
        </Panel>
        {forced ? null : (
          <div className="space-y-6 lg:sticky lg:top-6">
            <Panel title="Signed-in devices" icon={MonitorSmartphone}>
              <SignOutOtherDevicesButton count={otherSessions} />
            </Panel>
            <Panel title="Details" icon={IdCard}>
              <DetailList
                items={[
                  { label: "Name", value: me.name },
                  { label: "Username", value: me.username ?? "None" },
                  { label: "Email", value: me.email ?? "None" },
                  {
                    label: "Role",
                    value: me.role === "ADMIN" ? "Admin" : "Staff",
                  },
                ]}
              />
              <p className="mt-4 text-xs text-muted-foreground">
                To change your name, username, email or role, ask an admin.
              </p>
            </Panel>
          </div>
        )}
      </div>
    </div>
  );
}
