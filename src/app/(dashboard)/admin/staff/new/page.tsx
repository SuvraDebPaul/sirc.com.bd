// src/app/(dashboard)/admin/staff/new/page.tsx
import { ListChecks, UserPlus } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/page-skeleton";
import { StaffDetailsForm } from "@/components/admin/staff-forms";
import { PageHeader, Panel } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Add staff" };

export default function NewStaffPage() {
  return (
    <div className="mx-auto max-w-6xl">
      <PageHeader
        section="/admin/staff/new"
        back={{ href: "/admin/staff", label: "Staff" }}
        title="Add staff"
        description="You'll get a temporary password to give them. They choose their own when they first sign in."
      />
      {/* Admins only: checked inside <Suspense> so navigation stays instant */}
      <Suspense fallback={<AdminPageSkeleton />}>
        <NewStaffView />
      </Suspense>
    </div>
  );
}

async function NewStaffView() {
  await requireAdmin();
  return (
    <div className="grid gap-6 lg:grid-cols-3 lg:items-start">
      <Panel title="Their details" icon={UserPlus} className="lg:col-span-2">
        <StaffDetailsForm />
      </Panel>
      <Panel
        title="What happens next"
        icon={ListChecks}
        className="lg:sticky lg:top-24"
      >
        <ol className="space-y-4 text-sm">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="flex gap-3">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                {i + 1}
              </span>
              <span>
                <span className="block font-medium">{title}</span>
                <span className="text-muted-foreground">{text}</span>
              </span>
            </li>
          ))}
        </ol>
      </Panel>
    </div>
  );
}

const STEPS = [
  [
    "Save the account",
    "You'll see a temporary password once. Copy it before leaving the page.",
  ],
  [
    "Give it to them in person",
    "Share it by phone or face to face rather than by email.",
  ],
  [
    "They choose their own",
    "At first sign-in they must set a new password before doing anything else.",
  ],
] as const;
