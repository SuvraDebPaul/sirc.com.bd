// src/app/(dashboard)/(writer)/not-found.tsx
// Shown when the article doesn't exist (or was deleted).
import Link from "next/link";
import { MessagePage } from "@/components/layout/message-page";
import { Button } from "@/components/ui/button";

export default function ArticleNotFound() {
  return (
    <MessagePage
      eyebrow="Not found"
      title="This article doesn't exist"
      actions={
        <Button asChild>
          <Link href="/admin/posts">Blog</Link>
        </Button>
      }
    >
      It may have been deleted, or the link is incomplete.
    </MessagePage>
  );
}
