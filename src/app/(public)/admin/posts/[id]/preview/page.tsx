// src/app/(public)/admin/posts/[id]/preview/page.tsx
// An article before it goes live, as visitors will see it. It's among the website's pages to
// get their header, footer and styles; the address is under /admin, so only staff open it.
// "new" is the article that isn't saved yet, which only the browser it's written in knows.
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArticlePreview } from "@/components/content/article-preview";
import { InstrumentShelf } from "@/components/content/instrument-shelf";
import { ContactCard } from "@/components/content/parts";
import { Container } from "@/components/layout/container";
import { getPostForEdit } from "@/lib/admin/website/posts";
import { requireStaff } from "@/lib/auth/session";
import { getInstrumentsFor, getProductCards } from "@/lib/catalog/data";
import { startValues } from "@/lib/content/article-copy";
import { linkedProducts, shownProducts } from "@/lib/content/rich-text";
import { dhakaToday } from "@/lib/dates";
import { UUID } from "@/lib/search-params";

export const metadata: Metadata = {
  title: "Preview",
  robots: { index: false, follow: false },
};

type Props = { params: Promise<{ id: string }> };

export default function PreviewPage(props: Props) {
  return (
    <Suspense fallback={<div className="min-h-dvh" aria-busy="true" />}>
      <PreviewView {...props} />
    </Suspense>
  );
}

async function PreviewView({ params }: Props) {
  const [{ id }] = await Promise.all([params, requireStaff()]);
  const fresh = id === "new";
  const post = !fresh && UUID.test(id) ? await getPostForEdit(id) : null;
  if (!post && !fresh) notFound();
  const inText = post ? shownProducts(post.body) : [];
  return (
    <>
      <Container className="py-8 lg:py-12">
        <ArticlePreview
          id={post?.id}
          saved={post ? startValues(post) : undefined}
          published={post?.status === "PUBLISHED"}
          products={inText.length ? await getProductCards(inText) : []}
          today={dhakaToday()}
        >
          <ContactCard
            title="Need this done?"
            text="Our engineers calibrate, test and inspect on your site or in our lab."
            action={{ label: "Request a quotation", href: "/request-quote" }}
          />
        </ArticlePreview>
      </Container>
      {post ? (
        <InstrumentShelf
          products={
            await getInstrumentsFor(
              linkedProducts(post.body).filter(
                (slug) => !inText.includes(slug),
              ),
              [],
            )
          }
          title="Instruments in this article"
          text="The models mentioned above, with specifications and prices."
        />
      ) : null}
    </>
  );
}
