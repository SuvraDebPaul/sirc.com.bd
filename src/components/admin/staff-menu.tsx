// src/components/admin/staff-menu.tsx
// Signed-in staff member and the sign-out button. Reads the session, so it renders
// inside a <Suspense> boundary in the admin layout.
import { LogOut } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { logout } from "@/app/(authentication)/login/actions";
import { getStaffBadge } from "@/lib/auth/session";

export async function StaffMenu() {
  const staff = await getStaffBadge();
  if (!staff) redirect("/login");
  const initials = staff.name
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="flex items-center gap-1">
      <Link
        href="/admin/account"
        title="Your account"
        className="-m-1 flex min-w-0 flex-1 items-center gap-3 rounded-lg p-1 hover:bg-muted"
      >
        <span
          aria-hidden="true"
          className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary"
        >
          {initials}
        </span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="block truncate text-sm font-medium">
            {staff.name}
          </span>
          <span className="block text-xs text-muted-foreground">
            {staff.role === "ADMIN" ? "Administrator" : "Staff"}
          </span>
        </span>
      </Link>
      <form action={logout}>
        <button
          type="submit"
          aria-label="Sign out"
          title="Sign out"
          className="grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <LogOut className="size-4" />
        </button>
      </form>
    </div>
  );
}

export function StaffMenuSkeleton() {
  return (
    <div className="flex items-center gap-3">
      <span className="size-9 animate-pulse rounded-full bg-muted" />
      <span className="h-8 flex-1 animate-pulse rounded bg-muted" />
    </div>
  );
}
