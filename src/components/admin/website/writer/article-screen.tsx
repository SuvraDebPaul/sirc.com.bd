// src/components/admin/website/writer/article-screen.tsx
// Reads an article for the screen it's changed on: as text, or as visitors see it.
import { notFound } from "next/navigation";
import { deletePost } from "@/lib/admin/website/post-actions";
import { getPostForEdit } from "@/lib/admin/website/posts";
import { topicSuggestions } from "@/lib/admin/website/topics";
import { requireStaff } from "@/lib/auth/session";
import { UUID } from "@/lib/search-params";
import { ArticleWriter } from "./article-writer";

export type ScreenProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function ArticleScreen({
  params,
  searchParams,
  visual = false,
}: ScreenProps & { visual?: boolean }) {
  const [{ id }, sp, me] = await Promise.all([
    params,
    searchParams,
    requireStaff(),
  ]);
  // "new" is the one that isn't saved yet, which only the browser it's written in knows
  if (visual && id === "new")
    return <ArticleWriter names={await topicSuggestions()} visual />;
  if (!UUID.test(id)) notFound();
  const [post, names] = await Promise.all([
    getPostForEdit(id),
    topicSuggestions(),
  ]);
  if (!post) notFound();
  return (
    <ArticleWriter
      key={post.id}
      post={post}
      names={names}
      visual={visual}
      created={sp.created === "1"}
      onDelete={
        me.role === "ADMIN" ? deletePost.bind(null, id, false) : undefined
      }
    />
  );
}
