// src/app/(dashboard)/admin/posts/topics/page.tsx
import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminPageSkeleton } from "@/components/admin/layout/page-skeleton";
import { TopicList } from "@/components/admin/website/topic-list";
import { listTopics } from "@/lib/admin/website/topics";

export const metadata: Metadata = { title: "Blog categories and tags" };

export default function TopicsPage() {
  // The session is read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<AdminPageSkeleton cards />}>
      <TopicsView />
    </Suspense>
  );
}

async function TopicsView() {
  const { me, rows } = await listTopics();
  return (
    <div className="mx-auto max-w-[88rem]">
      {/* The top bar shows the page name */}
      <h1 className="sr-only">Blog categories and tags</h1>
      <TopicList rows={rows} canDelete={me.role === "ADMIN"} />
    </div>
  );
}
