// src/app/(dashboard)/admin/todo/page.tsx
// To do: everything waiting for someone, with the next step, a call and a WhatsApp message
// ready, and what has been put off until later.

import type { Metadata } from "next";
import { Suspense } from "react";
import { Loading } from "@/components/admin/overview/parts";
import {
  MorningEmailCard,
  TodoBoard,
} from "@/components/admin/todo/todo-board";
import { getTodo } from "@/lib/admin/todo/todo";
import { requireStaff } from "@/lib/auth/session";
import { getSalesSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "To do" };

export default function TodoPage() {
  return (
    <div className="mx-auto max-w-[88rem]">
      {/* The top bar shows the page name */}
      <h1 className="sr-only">To do</h1>
      {/* The session is read inside <Suspense> so navigation stays instant */}
      <Suspense
        fallback={
          <div className="space-y-5" aria-busy="true">
            <span className="sr-only">Loading…</span>
            <Loading className="h-40" />
            <Loading className="h-[34rem]" />
          </div>
        }
      >
        <TodoView />
      </Suspense>
    </div>
  );
}

async function TodoView() {
  const [staff, todo] = await Promise.all([requireStaff(), getTodo()]);
  const admin = staff.role === "ADMIN";
  return (
    <TodoBoard todo={todo} admin={admin}>
      {admin ? <MorningEmail /> : null}
    </TodoBoard>
  );
}

/** Admins only: who gets the list by email, and whether the schedule is running. */
async function MorningEmail() {
  const { reminderEmails } = await getSalesSettings();
  return (
    <MorningEmailCard
      emails={reminderEmails}
      scheduled={Boolean(process.env.CRON_SECRET)}
    />
  );
}
