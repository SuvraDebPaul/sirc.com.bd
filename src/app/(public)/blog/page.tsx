// src/app/(public)/blog/page.tsx

import type { Metadata } from "next";
import Link from "next/link";
import { CatalogHero } from "@/components/catalog/catalog-hero";
import { HeroPicture } from "@/components/catalog/showcase-picture";
import { PostCover } from "@/components/content/post-cover";
import { Container } from "@/components/layout/container";
import { ListJsonLd } from "@/components/seo/json-ld";
import { pagePicture } from "@/config/showcase";
import { getPublishedPosts, type PostSummary } from "@/lib/content/posts";
import { formatPostDate } from "@/lib/dates";
import { openGraph } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Test, measurement & calibration guides",
  description:
    "Practical guides from SIRC Engineering, Bangladesh: choosing test instruments, earth and insulation testing, calibration, thermography and power quality.",
  alternates: { canonical: "/blog" },
  openGraph: openGraph({ url: "/blog" }),
};

export default async function BlogPage() {
  const posts = await getPublishedPosts();
  const [lead, ...rest] = posts;
  return (
    <>
      <ListJsonLd
        type="Blog"
        name="SIRC Engineering blog"
        path="/blog"
        items={posts.map((p) => ({ name: p.title, href: `/blog/${p.slug}` }))}
      />
      <CatalogHero
        crumbs={[{ label: "Blog" }]}
        eyebrow="Resources"
        title="Blog"
        description="Practical notes from the field and the lab: how to choose, use and keep instruments you can trust."
        image={
          <HeroPicture
            picture={pagePicture("blog")}
            alt="Multimeter, clamp meter and earth tester"
          />
        }
      />
      <Container className="py-12 lg:py-16">
        {posts.length === 0 ? (
          <p className="text-muted-foreground">
            New articles are on their way. Check back soon.
          </p>
        ) : null}
        {lead ? <LeadPost post={lead} /> : null}
        <ul className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {rest.map((p) => (
            <li key={p.slug}>
              <Link
                href={`/blog/${p.slug}`}
                className="group flex h-full flex-col overflow-hidden rounded-2xl border bg-card p-6 transition-[border-color,box-shadow] hover:border-primary/40 hover:shadow-md"
              >
                <PostCover src={p.coverImage} className="-mx-6 -mt-6 mb-5" />
                <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                  <span className="rounded-full bg-primary/10 px-2.5 py-0.5 font-semibold text-primary">
                    {p.category}
                  </span>
                  {p.readMinutes} min read
                </p>
                <h2 className="mt-4 font-heading text-xl leading-snug font-semibold text-foreground group-hover:text-primary">
                  {p.title}
                </h2>
                <p className="mt-2 flex-1 leading-relaxed text-muted-foreground">
                  {p.excerpt}
                </p>
                <p className="mt-5 text-sm text-muted-foreground">
                  <time dateTime={p.publishedAt}>
                    {formatPostDate(p.publishedAt)}
                  </time>
                </p>
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </>
  );
}

/** The newest article, across the full width. */
function LeadPost({ post }: { post: PostSummary }) {
  return (
    <Link
      href={`/blog/${post.slug}`}
      className="group grid overflow-hidden rounded-2xl border bg-card transition-[border-color,box-shadow] hover:border-primary/40 hover:shadow-md lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"
    >
      <PostCover
        src={post.coverImage}
        className="lg:border-r lg:border-b-0 lg:[&_img]:h-full"
      />
      <div className="flex flex-col justify-center p-6 sm:p-8">
        <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
          <span className="rounded-full bg-primary/10 px-2.5 py-0.5 font-semibold text-primary">
            {post.category}
          </span>
          {post.readMinutes} min read
        </p>
        <h2 className="mt-4 font-heading text-2xl leading-tight font-semibold tracking-tight text-foreground group-hover:text-primary sm:text-3xl">
          {post.title}
        </h2>
        <p className="mt-3 leading-relaxed text-muted-foreground">
          {post.excerpt}
        </p>
        <p className="mt-5 text-sm text-muted-foreground">
          <time dateTime={post.publishedAt}>
            {formatPostDate(post.publishedAt)}
          </time>
        </p>
      </div>
    </Link>
  );
}
