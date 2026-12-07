// src/app/(public)/blog/page.tsx
import { BookOpen } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { CatalogHero, HeroIconBadge } from "@/components/catalog/catalog-hero";
import { Container } from "@/components/layout/container";
import { formatPostDate } from "@/lib/content/dates";
import { getPublishedPosts } from "@/lib/content/posts";

export const metadata: Metadata = {
  title: "Blog",
  description:
    "Practical guides on calibration, testing and inspection from the engineers at SIRC Engineering.",
  alternates: { canonical: "/blog" },
};

export default async function BlogPage() {
  const posts = await getPublishedPosts();
  return (
    <>
      <CatalogHero
        crumbs={[{ label: "Blog" }]}
        badge={
          <HeroIconBadge>
            <BookOpen />
          </HeroIconBadge>
        }
        eyebrow="Resources"
        title="Blog"
        description="Practical notes from the field and the lab: how to choose, use and keep instruments you can trust."
      />
      <Container className="py-12 lg:py-16">
        {posts.length === 0 ? (
          <p className="text-muted-foreground">
            New articles are on their way. Check back soon.
          </p>
        ) : null}
        <ul className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {posts.map((p) => (
            <li key={p.slug}>
              <Link
                href={`/blog/${p.slug}`}
                className="group flex h-full flex-col rounded-2xl border bg-card p-6 transition-[border-color,box-shadow] hover:border-primary/40 hover:shadow-md"
              >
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
