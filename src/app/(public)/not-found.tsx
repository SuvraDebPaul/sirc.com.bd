// src/app/(public)/not-found.tsx
// Shown when a page calls notFound(): unknown product, category or brand. Also used by
// app/global-not-found.tsx for addresses that match no page at all.
import Link from "next/link";
import { SearchForm } from "@/components/catalog/search-form";
import { MessagePage } from "@/components/layout/message-page";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <MessagePage
      eyebrow="Error 404"
      title="We couldn't find that page"
      search={<SearchForm className="w-full" />}
      actions={
        <>
          <Button asChild>
            <Link href="/products" prefetch={false}>
              Browse products
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/request-quote" prefetch={false}>
              Request a quote
            </Link>
          </Button>
        </>
      }
    >
      The product may have been renamed or retired. Search for it here, or tell
      us the model you need and we&apos;ll source it.
    </MessagePage>
  );
}
