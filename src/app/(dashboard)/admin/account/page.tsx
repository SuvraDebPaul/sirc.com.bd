// src/app/(dashboard)/admin/account/page.tsx
// Your own account: profile (picture, details, signature printed on documents), password
// and signed-in devices. Anyone signed in on a temporary password is sent here first and
// only sees the password form until they've chosen one.
import {
  IdCard,
  KeyRound,
  MonitorSmartphone,
  PenLine,
  UserRound,
} from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import {
  AvatarEditor,
  ProfileDetailsForm,
  SignatureEditor,
} from "@/components/admin/profile-forms";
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
      <PageHeader
        section="/admin/account"
        title="Your account"
        description="Your profile and signature appear on the quotations, invoices and receipts you sign."
      />
      {/* The session is read inside <Suspense> so navigation stays instant */}
      <Suspense fallback={<AdminPageSkeleton />}>
        <AccountView />
      </Suspense>
    </div>
  );
}

async function AccountView() {
  const { me, profile, otherSessions } = await getOwnAccount();
  const forced = me.mustChangePassword;

  if (forced)
    return (
      <div className="space-y-6">
        <p className="rounded-lg border border-amber-600/30 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <span className="font-medium">Welcome, {me.name.split(" ")[0]}.</span>{" "}
          You signed in with a temporary password. Choose your own password to
          continue; then you can fill in your profile and signature.
        </p>
        <Panel
          title="Choose your password"
          icon={KeyRound}
          className="max-w-2xl"
        >
          <ChangePasswordForm forced />
        </Panel>
      </div>
    );

  const missing = [
    !profile.designation && "designation",
    !profile.phone && "mobile number",
    !profile.signatureUrl && "signature",
    profile.name.trim().split(/\s+/).length < 2 && "full name",
  ].filter(Boolean) as string[];

  return (
    <div className="space-y-6">
      {missing.length ? (
        <p className="rounded-lg border border-amber-600/30 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          Your documents are missing your {missing.join(", ")}. Add{" "}
          {missing.length === 1 ? "it" : "them"} below so quotations and
          invoices print a complete signature block.
        </p>
      ) : null}
      <div className="grid gap-6 lg:grid-cols-3 lg:items-start">
        <div className="space-y-6 lg:col-span-2">
          <Panel title="Profile" icon={UserRound}>
            <div className="space-y-6" key={profile.updatedAt.toISOString()}>
              <AvatarEditor staff={profile} />
              <div className="border-t pt-6">
                <ProfileDetailsForm staff={profile} />
              </div>
            </div>
          </Panel>
          <Panel
            title="Signature"
            icon={PenLine}
            description="Printed above your name on the quotations, invoices and money receipts you sign."
          >
            <SignatureEditor staff={profile} />
          </Panel>
          <Panel title="Change password" icon={KeyRound}>
            <ChangePasswordForm forced={false} />
          </Panel>
        </div>
        <div className="space-y-6 lg:sticky lg:top-24">
          <Panel title="Signed-in devices" icon={MonitorSmartphone}>
            <SignOutOtherDevicesButton count={otherSessions} />
          </Panel>
          <Panel title="Sign-in" icon={IdCard}>
            <DetailList
              items={[
                { label: "Username", value: me.username ?? "None" },
                { label: "Email", value: me.email ?? "None" },
                {
                  label: "Role",
                  value: me.role === "ADMIN" ? "Admin" : "Staff",
                },
              ]}
            />
            <p className="mt-4 text-xs text-muted-foreground">
              To change your username, sign-in email or role, ask an admin.
            </p>
          </Panel>
        </div>
      </div>
    </div>
  );
}
