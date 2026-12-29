// src/components/content/article-view.tsx
// An article as visitors read it. The page on the website and the preview in the back office
// both use it, so it runs in the browser as well: nothing here may read data.
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import type { ProductCard } from "@/lib/catalog/types";
import type { PostSummary } from "@/lib/content/posts";
import { headingsOf, type RichDoc } from "@/lib/content/rich-text";
import { formatPostDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { articleLook } from "./blocks/look";
import { CoverImage } from "./cover-image";
import { RichText } from "./rich-text";
import { TopicLink } from "./topic-link";

export function ArticleView({
  post,
  products,
  children,
}: {
  post: Omit<PostSummary, "slug"> & { body: RichDoc };
  /** Those shown in the text, as they are now. */
  products: ProductCard[];
  /** Beside it, under the contents. */
  children?: ReactNode;
}) {
  const headings = headingsOf(post.body);
  return (
    <div className="mt-8 grid gap-12 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-16">
      <article className="min-w-0">
        <header className="max-w-3xl">
          <p className={articleLook.meta}>
            <TopicLink
              kind="category"
              name={post.category}
              className={`${articleLook.category} [a&]:hover:bg-primary/20`}
            />
            <time dateTime={post.publishedAt}>
              {formatPostDate(post.publishedAt)}
            </time>
            <span aria-hidden="true">·</span>
            {post.readMinutes} min read
          </p>
          <h1
            className={cn(articleLook.title, "mt-4 text-balance sm:text-4xl")}
          >
            {post.title}
          </h1>
          <p className={`mt-4 ${articleLook.excerpt}`}>{post.excerpt}</p>
          <p className={articleLook.author}>By {post.author}</p>
        </header>
        <CoverImage
          src={post.coverImage}
          alt={post.title}
          className={articleLook.cover}
        />
        <div className={articleLook.text}>
          <RichText doc={post.body} products={products} />
        </div>
        {post.tags.length ? (
          <ul className={articleLook.tags}>
            {post.tags.map((t) => (
              <li key={t}>
                <TopicLink
                  kind="tag"
                  name={t}
                  className={`${articleLook.tag} transition-colors [a&]:hover:border-primary/40 [a&]:hover:text-primary`}
                />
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
            className={`${articleLook.contents.box} hidden lg:block`}
          >
            <h2 id="in-this-article" className={articleLook.contents.title}>
              In this article
            </h2>
            <ul className={articleLook.contents.list}>
              {headings.map((h) => (
                <li key={h.id}>
                  <a
                    href={`#${h.id}`}
                    className={`${articleLook.contents.line} transition-colors hover:border-primary hover:text-primary`}
                  >
                    {h.text}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
        {children}
      </aside>
    </div>
  );
}
