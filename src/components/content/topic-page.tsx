// src/components/content/topic-page.tsx
// The page of a blog category or tag: its articles, newest first.
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { CatalogHero } from "@/components/catalog/catalog-hero";
import { Container } from "@/components/layout/container";
import { ListJsonLd } from "@/components/seo/json-ld";
import { plural } from "@/lib/catalog/format";
import type { TopicPosts } from "@/lib/content/posts";
import { ENOUGH_ARTICLES, type TopicKind } from "@/lib/content/topics";
import { metaDescription, openGraph, pageTitle } from "@/lib/seo";
import { PostList } from "./post-list";

type Props = { kind: TopicKind; slug: string; topic: TopicPosts };

export function topicMetadata(
  kind: TopicKind,
  slug: string,
  topic: TopicPosts | null,
): Metadata {
  if (!topic) return { title: "Not found" };
  const { name, posts } = topic;
  const url = `/blog/${kind}/${slug}`;
  const cover = posts.find((p) => p.coverImage)?.coverImage;
  return {
    title: pageTitle(`${name}: practical articles`),
    description: metaDescription(
      `${name}: ${plural(posts.length, "article")} from SIRC Engineering, Bangladesh. ${posts.map((p) => p.title).join(". ")}`,
    ),
    alternates: { canonical: url },
    openGraph: openGraph({ url, ...(cover ? { images: [cover] } : {}) }),
    // Its links still count; the page itself has too little on it (see topics.ts)
    ...(posts.length < ENOUGH_ARTICLES
      ? { robots: { index: false, follow: true } }
      : {}),
  };
}

export const TopicPage = ({ kind, slug, topic: { name, posts } }: Props) => (
  <>
    <ListJsonLd
      name={`${name}: articles`}
      path={`/blog/${kind}/${slug}`}
      items={posts.map((p) => ({ name: p.title, href: `/blog/${p.slug}` }))}
    />
    <CatalogHero
      crumbs={[{ label: "Blog", href: "/blog" }, { label: name }]}
      eyebrow={kind === "category" ? "Blog category" : "Blog tag"}
      title={name}
      description={`${plural(posts.length, "article")} from our work in the field and the lab.`}
    />
    <Container className="py-8 lg:py-12">
      <PostList posts={posts} />
      <Link
        href="/blog"
        className="mt-10 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden="true" /> All articles
      </Link>
    </Container>
  </>
);
