// src/app/(dashboard)/admin/not-found.tsx
// Shown when a record in the back office doesn't exist (or was deleted).
import Link from "next/link";
import { MessagePage } from "@/components/layout/message-page";
import { Button } from "@/components/ui/button";

export default function RecordNotFound() {
  return (
    <MessagePage
      eyebrow="Not found"
      title="This record doesn't exist"
      actions={
        <Button asChild>
          <Link href="/admin">Overview</Link>
        </Button>
      }
    >
      It may have been deleted, or the link is incomplete. Use the search at the
      top to find it by number or name.
    </MessagePage>
  );
}
