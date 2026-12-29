// src/lib/admin/website/topic-actions.ts
// Renaming, merging and removing the blog's categories and tags. They're written on the
// articles themselves, so each of these changes every article that has the name.
"use server";

import { z } from "zod";
import { requireAdmin, requireStaff } from "@/lib/auth/session";
import {
  knownSpelling,
  TOPIC_KINDS,
  TOPIC_MAX,
  type TopicKind,
} from "@/lib/content/topics";
import { prisma } from "@/lib/prisma";
import { refreshContent } from "./content-save";
import { topicNamesInUse } from "./topics";

type Result = { error?: string; name?: string };

const schema = z.object({
  kind: z.enum(TOPIC_KINDS),
  from: z.string().min(1).max(100),
});
const newName = z
  .string()
  .max(200)
  .transform((v) => v.trim().replace(/\s+/g, " "));

/** Writes `to` in place of `from` on every article; without `to`, a tag is taken off. */
async function replace(
  kind: TopicKind,
  from: string,
  to: string | null,
  staffId: string,
): Promise<Result> {
  const posts = await prisma.post.findMany({
    where: kind === "category" ? { category: from } : { tags: { has: from } },
    select: {
      id: true,
      slug: true,
      status: true,
      coverImage: true,
      category: true,
      tags: true,
    },
  });
  if (!posts.length) return { error: `No article has “${from}” any more.` };
  const changes = posts.map((post) => ({
    post,
    data:
      kind === "category"
        ? { category: to ?? post.category }
        : {
            tags: [
              ...new Set(
                post.tags.flatMap((t) => (t === from ? (to ?? []) : t)),
              ),
            ],
          },
  }));
  await prisma.$transaction(
    changes.map(({ post, data }) =>
      prisma.post.update({
        where: { id: post.id },
        data: { ...data, updatedById: staffId },
        select: { id: true },
      }),
    ),
  );
  for (const { post, data } of changes)
    refreshContent("posts", post, { ...post, ...data });
  return to ? { name: to } : {};
}

/** Gives a category or tag another name. A name that's in use already joins the two. */
export async function renameTopic(
  kind: TopicKind,
  from: string,
  to: string,
): Promise<Result> {
  const staff = await requireStaff();
  const known = schema.safeParse({ kind, from });
  const typed = newName.safeParse(to);
  if (!known.success || !typed.success)
    return { error: "That name can't be used." };
  const { data } = known;
  const max = TOPIC_MAX[data.kind];
  if (typed.data.length < (data.kind === "category" ? 2 : 1))
    return { error: "Enter a name." };
  if (typed.data.length > max)
    return { error: `Keep it under ${max} characters.` };
  // The article form writes tags with commas between them
  if (data.kind === "tag" && typed.data.includes(","))
    return { error: "A tag can't have a comma in it." };
  const others = (await topicNamesInUse())[data.kind].filter((n) => n !== from);
  const name = knownSpelling(typed.data, others);
  if (name === data.from) return { error: "That's the name it has now." };
  return replace(data.kind, data.from, name, staff.id);
}

/** Takes a tag off every article. A category can't be: each article needs one. */
export async function removeTag(name: string): Promise<Result> {
  const staff = await requireAdmin();
  const known = schema.safeParse({ kind: "tag", from: name });
  if (!known.success) return { error: "That tag can't be removed." };
  return replace("tag", known.data.from, null, staff.id);
}
