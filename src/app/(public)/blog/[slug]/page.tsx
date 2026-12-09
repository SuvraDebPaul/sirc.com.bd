// src/app/(public)/blog/[slug]/page.tsx

import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Breadcrumbs } from "@/components/catalog/breadcrumbs";
import { ContentSkeleton } from "@/components/content/content-skeleton";
import { ContactCard } from "@/components/content/parts";
import { RichText } from "@/components/content/rich-text";
import { Container } from "@/components/layout/container";
import { JsonLd } from "@/components/seo/json-ld";
import { absoluteUrl, siteConfig } from "@/config/site";
import { formatPostDate } from "@/lib/content/dates";
import { getPublishedPost, getPublishedPosts } from "@/lib/content/posts";
import { cloudinaryLoader, isCloudinaryUrl } from "@/lib/images/cloudinary-url";
import { openGraph } from "@/lib/seo";

type Props = { params: Promise<{ slug: string }> };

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
    title: post.title,
    description: post.excerpt,
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: openGraph({
      type: "article",
      title: post.title,
      description: post.excerpt,
      publishedTime: post.publishedAt,
      ...(post.coverImage ? { images: [post.coverImage] } : {}),
    }),
  };
}

export default function PostPage({ params }: Props) {
  // params are awaited inside <Suspense> so client navigations get an instant shell
  return (
    <Suspense fallback={<ContentSkeleton />}>
      <PostView params={params} />
    </Suspense>
  );
}

async function PostView({ params }: Props) {
  const post = await getPublishedPost((await params).slug);
  if (!post) notFound();
  const more = (await getPublishedPosts())
    .filter((p) => p.slug !== post.slug)
    .slice(0, 3);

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
            {post.coverImage ? (
              // biome-ignore lint/performance/noImgElement: cover sized by Cloudinary below
              <img
                src={coverUrl(post.coverImage)}
                alt=""
                className="mt-8 aspect-[16/9] w-full max-w-3xl rounded-2xl border bg-muted/30 object-cover"
              />
            ) : null}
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
            <ContactCard
              title="Need this done?"
              text="Our engineers calibrate, test and inspect on your site or in our lab."
              action={{ label: "Request a quotation", href: "/request-quote" }}
              whatsappMessage={`Hello SIRC, I read "${post.title}" and have a question.`}
            />
            {more.length ? (
              <nav aria-label="More articles">
                <h2 className="text-sm font-semibold">More articles</h2>
                <ul className="mt-3 space-y-3">
                  {more.map((p) => (
                    <li key={p.slug}>
                      <Link
                        href={`/blog/${p.slug}`}
                        className="block rounded-xl border p-4 transition-colors hover:border-primary/40"
                      >
                        <span className="text-xs text-muted-foreground">
                          {p.category}
                        </span>
                        <span className="mt-0.5 block leading-snug font-medium">
                          {p.title}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ) : null}
          </aside>
        </div>
      </Container>
    </>
  );
}

/** A 1600-px copy from Cloudinary; other links as they are. */
const coverUrl = (url: string) =>
  isCloudinaryUrl(url)
    ? cloudinaryLoader({ src: url, width: 1600, quality: undefined })
    : url;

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
