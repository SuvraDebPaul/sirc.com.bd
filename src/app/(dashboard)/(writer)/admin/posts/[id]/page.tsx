// src/app/(dashboard)/(writer)/admin/posts/[id]/page.tsx
import type { Metadata } from "next";
import { Suspense } from "react";
import {
  ArticleScreen,
  type ScreenProps,
} from "@/components/admin/website/writer/article-screen";
import { WriterSkeleton } from "@/components/admin/website/writer/writer-skeleton";

export const metadata: Metadata = { title: "Edit article" };

export default function EditPostPage(props: ScreenProps) {
  // Session, params and searchParams are read inside <Suspense> so navigation stays instant
  return (
    <Suspense fallback={<WriterSkeleton />}>
      <ArticleScreen {...props} />
    </Suspense>
  );
}
