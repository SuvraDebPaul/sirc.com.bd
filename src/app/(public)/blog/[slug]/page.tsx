// src/app/(public)/blog/[slug]/page.tsx

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/catalog/breadcrumbs";
import { SectionHeading } from "@/components/catalog/section-heading";
import { ArticleView } from "@/components/content/article-view";
import { InstrumentShelf } from "@/components/content/instrument-shelf";
import { ContactCard } from "@/components/content/parts";
import { PostCard } from "@/components/content/post-card";
import { Container } from "@/components/layout/container";
import { ArticleJsonLd } from "@/components/seo/article-json-ld";
import { FaqFromText } from "@/components/seo/json-ld";
import { getInstrumentsFor, getProductCards } from "@/lib/catalog/data";
import { getPublishedPost, getPublishedPosts } from "@/lib/content/posts";
import { linkedProducts, shownProducts } from "@/lib/content/rich-text";
import { openGraph, pageTitle } from "@/lib/seo";

type Props = { params: Promise<{ slug: string }> };

// The whole page is in the first HTML, with a real 404 for unknown addresses. Without this,
// Next.js answers 200 with a placeholder and sends the content after it.
export const ensureStatic = "navigation";
export const instant = false;

export async function generateStaticParams() {
  const posts = await getPublishedPosts();
  // Cache Components needs at least one path; an unknown slug simply 404s
  return posts.length
    ? posts.map((p) => ({ slug: p.slug }))
    : [{ slug: "coming-soon" }];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await getPublishedPost((await params).slug);
  if (!post) return { title: "Not found" };
  return {
    title: pageTitle(post.title),
    description: post.excerpt,
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: openGraph({
      url: `/blog/${post.slug}`,
      type: "article",
      title: post.title,
      description: post.excerpt,
      publishedTime: post.publishedAt,
      ...(post.coverImage ? { images: [post.coverImage] } : {}),
    }),
  };
}

export default async function PostPage({ params }: Props) {
  const post = await getPublishedPost((await params).slug);
  if (!post) notFound();
  // Closest in subject first: shared tags, then the same category, then newest
  const closeness = (p: { tags: string[]; category: string }) =>
    p.tags.filter((t) => post.tags.includes(t)).length * 2 +
    (p.category === post.category ? 1 : 0);
  const inText = shownProducts(post.body);
  const [products, shelf] = await Promise.all([
    inText.length ? getProductCards(inText) : [],
    // Those already in the text needn't be shown twice
    getInstrumentsFor(
      linkedProducts(post.body).filter((slug) => !inText.includes(slug)),
      [],
    ),
  ]);
  const more = (await getPublishedPosts())
    .filter((p) => p.slug !== post.slug)
    .toSorted((a, b) => closeness(b) - closeness(a))
    .slice(0, 4);

  return (
    <>
      <ArticleJsonLd post={post} />
      <FaqFromText doc={post.body} />
      <Container className="py-8 lg:py-12">
        <Breadcrumbs
          items={[{ label: "Blog", href: "/blog" }, { label: post.title }]}
        />
        <ArticleView post={post} products={products}>
          <ContactCard
            title="Need this done?"
            text="Our engineers calibrate, test and inspect on your site or in our lab."
            action={{ label: "Request a quotation", href: "/request-quote" }}
            whatsappMessage={`Hello SIRC, I read "${post.title}" and have a question.`}
          />
        </ArticleView>
      </Container>

      <InstrumentShelf
        products={shelf}
        title="Instruments in this article"
        text="The models mentioned above, with specifications and prices."
      />

      {more.length ? (
        <section aria-labelledby="more-articles" className="border-t">
          <Container className="py-12 lg:py-16">
            <SectionHeading
              id="more-articles"
              eyebrow="Keep reading"
              title="More articles"
              action={{ label: "All articles", href: "/blog" }}
            />
            <ul className="mt-7 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
              {more.map((p) => (
                <li key={p.slug}>
                  <PostCard post={p} excerpt={false} />
                </li>
              ))}
            </ul>
          </Container>
        </section>
      ) : null}
    </>
  );
}
