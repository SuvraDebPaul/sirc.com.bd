// src/app/(dashboard)/(writer)/admin/posts/new/page.tsx
import type { Metadata } from "next";
import { Suspense } from "react";
import { ArticleWriter } from "@/components/admin/website/writer/article-writer";
import { WriterSkeleton } from "@/components/admin/website/writer/writer-skeleton";
import { topicSuggestions } from "@/lib/admin/website/topics";

export const metadata: Metadata = { title: "New article" };

export default function NewPostPage() {
  // The session is read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<WriterSkeleton />}>
      <NewPostView />
    </Suspense>
  );
}

async function NewPostView() {
  return <ArticleWriter names={await topicSuggestions()} />;
}
