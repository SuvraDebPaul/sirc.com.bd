// src/app/(public)/blog/[slug]/page.tsx

import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/catalog/breadcrumbs";
import { SectionHeading } from "@/components/catalog/section-heading";
import { CoverImage } from "@/components/content/cover-image";
import { InstrumentShelf } from "@/components/content/instrument-shelf";
import { ContactCard } from "@/components/content/parts";
import { PostCard } from "@/components/content/post-card";
import { RichText } from "@/components/content/rich-text";
import { Container } from "@/components/layout/container";
import { FaqFromText, JsonLd } from "@/components/seo/json-ld";
import { absoluteUrl, siteConfig, toSlug } from "@/config/site";
import { getInstrumentsFor } from "@/lib/catalog/data";
import { formatPostDate } from "@/lib/content/dates";
import { getPublishedPost, getPublishedPosts } from "@/lib/content/posts";
import { headingsOf, linkedProducts } from "@/lib/content/rich-text";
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
  const products = await getInstrumentsFor(linkedProducts(post.body), []);
  const headings = headingsOf(post.body);
  const more = (await getPublishedPosts())
    .filter((p) => p.slug !== post.slug)
    .toSorted((a, b) => closeness(b) - closeness(a))
    .slice(0, 4);

  return (
    <>
      <ArticleJsonLd
        title={post.title}
        excerpt={post.excerpt}
        date={post.publishedAt}
        modified={post.updatedAt}
        image={post.coverImage}
        slug={post.slug}
      />
      <FaqFromText doc={post.body} />
      <Container className="py-8 lg:py-12">
        <Breadcrumbs
          items={[{ label: "Blog", href: "/blog" }, { label: post.title }]}
        />
        <div className="mt-8 grid gap-12 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-16">
          <article className="min-w-0">
            <header className="max-w-3xl">
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
                  {post.category}
                </span>
                <time dateTime={post.publishedAt}>
                  {formatPostDate(post.publishedAt)}
                </time>
                <span aria-hidden="true">·</span>
                {post.readMinutes} min read
              </p>
              <h1 className="mt-4 font-heading text-3xl leading-tight font-semibold tracking-tight text-balance text-foreground sm:text-4xl">
                {post.title}
              </h1>
              <p className="mt-4 text-lg leading-relaxed text-muted-foreground">
                {post.excerpt}
              </p>
              <p className="mt-4 text-sm text-muted-foreground">
                By {post.author}
              </p>
            </header>
            <CoverImage
              src={post.coverImage}
              alt={post.title}
              className="mt-8 max-w-3xl"
            />
            <div className="mt-8 max-w-3xl border-t pt-8">
              <RichText doc={post.body} />
            </div>
            {post.tags.length ? (
              <ul className="mt-10 flex max-w-3xl flex-wrap gap-2 border-t pt-6">
                {post.tags.map((t) => (
                  <li
                    key={t}
                    className="rounded-full border px-3 py-1 text-xs text-muted-foreground"
                  >
                    {t}
                  </li>
                ))}
              </ul>
            ) : null}
            <Link
              href="/blog"
              className="mt-8 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
            >
              <ArrowLeft className="size-4" aria-hidden="true" /> All articles
            </Link>
          </article>

          <aside className="space-y-6 lg:sticky lg:top-[calc(var(--header-h)+1.5rem)] lg:self-start">
            {headings.length > 2 ? (
              <nav
                aria-labelledby="in-this-article"
                className="hidden rounded-2xl border bg-card p-6 lg:block"
              >
                <h2
                  id="in-this-article"
                  className="font-heading text-sm font-semibold text-foreground"
                >
                  In this article
                </h2>
                <ul className="mt-3 space-y-2 border-l text-sm">
                  {headings.map((h) => (
                    <li key={h}>
                      <a
                        href={`#${toSlug(h)}`}
                        className="-ml-px block border-l border-transparent pl-4 leading-snug text-muted-foreground transition-colors hover:border-primary hover:text-primary"
                      >
                        {h}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>
            ) : null}
            <ContactCard
              title="Need this done?"
              text="Our engineers calibrate, test and inspect on your site or in our lab."
              action={{ label: "Request a quotation", href: "/request-quote" }}
              whatsappMessage={`Hello SIRC, I read "${post.title}" and have a question.`}
            />
          </aside>
        </div>
      </Container>

      <InstrumentShelf
        products={products}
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

/** A 1600-px copy from Cloudinary; other links as they are. */
function ArticleJsonLd({
  title,
  excerpt,
  date,
  modified,
  image,
  slug,
}: {
  title: string;
  excerpt: string;
  date: string;
  modified: string;
  image: string | null;
  slug: string;
}) {
  const url = absoluteUrl(`/blog/${slug}`);
  const organization = {
    "@type": "Organization",
    "@id": absoluteUrl("/#organization"),
    name: siteConfig.name,
    logo: { "@type": "ImageObject", url: absoluteUrl("/logo.png") },
  };
  return (
    <JsonLd
      data={{
        "@type": "BlogPosting",
        headline: title,
        description: excerpt,
        datePublished: date,
        dateModified: modified,
        image: image ?? undefined,
        url,
        mainEntityOfPage: url,
        author: organization,
        publisher: organization,
      }}
    />
  );
}
