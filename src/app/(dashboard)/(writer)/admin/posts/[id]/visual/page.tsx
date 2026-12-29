// src/app/(dashboard)/(writer)/admin/posts/[id]/visual/page.tsx
// An article as visitors see it, changed where it stands. For one that's new, [id] is "new".
import type { Metadata } from "next";
import { Suspense } from "react";
import {
  ArticleScreen,
  type ScreenProps,
} from "@/components/admin/website/writer/article-screen";
import { WriterSkeleton } from "@/components/admin/website/writer/writer-skeleton";

export const metadata: Metadata = { title: "Edit visually" };

export default function VisualPostPage(props: ScreenProps) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<WriterSkeleton />}>
      <ArticleScreen {...props} visual />
    </Suspense>
  );
}
