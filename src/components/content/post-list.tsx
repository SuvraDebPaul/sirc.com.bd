// src/components/content/post-list.tsx
// Articles as on the blog: the first across the full width, the others in cards below it.
// Two are shown side by side.
import Link from "next/link";
import type { PostSummary } from "@/lib/content/posts";
import { formatPostDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { PostCover } from "./post-cover";

export function PostList({ posts }: { posts: PostSummary[] }) {
  const pair = posts.length === 2;
  const lead = pair ? undefined : posts[0];
  const rest = pair ? posts : posts.slice(1);
  return (
    <>
      {lead ? <LeadPost post={lead} /> : null}
      {rest.length ? (
        <ul
          className={cn(
            "grid gap-6 md:grid-cols-2",
            !pair && "mt-6 lg:grid-cols-3",
          )}
        >
          {rest.map((p) => (
            <li key={p.slug}>
              <Link
                href={`/blog/${p.slug}`}
                className="group flex h-full flex-col overflow-hidden rounded-2xl border bg-card p-6 transition-[border-color,box-shadow] hover:border-primary/40 hover:shadow-md"
              >
                <PostCover src={p.coverImage} className="-mx-6 -mt-6 mb-5" />
                <Kicker post={p} />
                <h2 className="mt-4 font-heading text-xl leading-snug font-semibold text-foreground group-hover:text-primary">
                  {p.title}
                </h2>
                <p className="mt-2 flex-1 leading-relaxed text-muted-foreground">
                  {p.excerpt}
                </p>
                <PostDate post={p} />
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}

const LeadPost = ({ post }: { post: PostSummary }) => (
  <Link
    href={`/blog/${post.slug}`}
    className="group grid overflow-hidden rounded-2xl border bg-card transition-[border-color,box-shadow] hover:border-primary/40 hover:shadow-md lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"
  >
    <PostCover
      src={post.coverImage}
      className="lg:border-r lg:border-b-0 lg:[&_img]:h-full"
    />
    <div className="flex flex-col justify-center p-6 sm:p-8">
      <Kicker post={post} />
      <h2 className="mt-4 font-heading text-2xl leading-tight font-semibold tracking-tight text-foreground group-hover:text-primary sm:text-3xl">
        {post.title}
      </h2>
      <p className="mt-3 leading-relaxed text-muted-foreground">
        {post.excerpt}
      </p>
      <PostDate post={post} />
    </div>
  </Link>
);

const Kicker = ({ post }: { post: PostSummary }) => (
  <p className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
    <span className="rounded-full bg-primary/10 px-2.5 py-0.5 font-semibold text-primary">
      {post.category}
    </span>
    {post.readMinutes} min read
  </p>
);

const PostDate = ({ post }: { post: PostSummary }) => (
  <p className="mt-5 text-sm text-muted-foreground">
    <time dateTime={post.publishedAt}>{formatPostDate(post.publishedAt)}</time>
  </p>
);
