// src/components/content/post-card.tsx
// An article on a list: cover, category, title and (optionally) the excerpt.
import Link from "next/link";
import type { PostSummary } from "@/lib/content/posts";
import { PostCover } from "./post-cover";

export function PostCard({
  post,
  excerpt = true,
}: {
  post: Pick<
    PostSummary,
    "slug" | "title" | "category" | "excerpt" | "coverImage"
  >;
  excerpt?: boolean;
}) {
  return (
    <Link
      href={`/blog/${post.slug}`}
      prefetch={false}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border bg-card transition-[border-color,box-shadow] hover:border-primary/40 hover:shadow-md"
    >
      <PostCover src={post.coverImage} />
      <div className="flex flex-1 flex-col p-5">
        <span className="text-xs font-semibold text-primary">
          {post.category}
        </span>
        <h3 className="mt-1.5 font-heading text-lg leading-snug font-semibold text-foreground group-hover:text-primary">
          {post.title}
        </h3>
        {excerpt ? (
          <span className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted-foreground">
            {post.excerpt}
          </span>
        ) : null}
      </div>
    </Link>
  );
}
