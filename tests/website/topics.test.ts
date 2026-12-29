// tests/website/topics.test.ts
// The blog's categories and tags: their pages, renaming, merging and removing, and what a
// save refreshes on the website.
import { tags } from "next/cache";
import {
  deletePost,
  savePost,
  showPost,
} from "@/lib/admin/website/post-actions";
import { getPostForEdit } from "@/lib/admin/website/posts";
import { removeTag, renameTopic } from "@/lib/admin/website/topic-actions";
import { listTopics } from "@/lib/admin/website/topics";
import { who } from "@/lib/auth/session";
import { getPublishedPosts, getTopic, topicsToMake } from "@/lib/content/posts";
import { knownSpelling, topicPath, topicsOf } from "@/lib/content/topics";
import { prisma } from "@/lib/prisma";
import { check, form, is, save, test } from "../helpers";
import { labelsOf } from "../stubs/cache";

const asked = tags as unknown as Set<string>;
/** What a save refreshes. */
async function refreshed(work: () => Promise<unknown>) {
  asked.clear();
  const result = await save(work());
  return { result, tags: [...asked].sort() };
}
const topicTags = (all: string[]) =>
  all.filter((t) => /^post-(category|tag):/.test(t));

async function formOf(id: string, change: object = {}) {
  const p = await getPostForEdit(id);
  if (!p) throw new Error("no article");
  return form({
    id: p.id,
    title: p.title,
    slug: p.slug,
    excerpt: p.excerpt,
    category: p.category,
    author: p.author,
    tags: p.tags.join(", "),
    coverImage: p.coverImage,
    publishedAt: p.publishedAt,
    body: JSON.stringify(p.body),
    updatedAt: p.updatedAt.toISOString(),
    intent: "save",
    ...change,
  });
}
const bySlug = (slug: string) =>
  prisma.post.findUniqueOrThrow({ where: { slug } });

test(async () => {
  /* names and addresses */
  is("address of a name", topicPath("tag", "Cat 6 & 7"), "/blog/tag/cat-6-7");
  is("no address without letters", topicPath("tag", "আর্থিং"), null);
  is("known spelling", knownSpelling("earthing", ["Earthing"]), "Earthing");
  is(
    "other alphabets don't count as the same",
    knownSpelling("আর্থিং", ["ক্যালিব্রেশন"]),
    "আর্থিং",
  );

  /* the pages show what the articles say */
  const posts = await getPublishedPosts();
  for (const kind of ["category", "tag"] as const) {
    const topics = topicsOf(kind, posts);
    let right = 0;
    for (const t of topics) {
      const page = await getTopic(kind, t.slug);
      if (page?.name === t.name && page.posts.length === t.count) right++;
      else check(`page of ${t.name}`, false, page?.posts.length);
    }
    is(`every ${kind} has its page`, right, topics.length);
  }
  is("unknown one has none", await getTopic("tag", "no-such-tag"), null);
  is(
    "every category is made while publishing",
    (await topicsToMake("category")).length,
    topicsOf("category", posts).length,
  );
  is("tags with few articles aren't", (await topicsToMake("tag")).length, 1);
  is(
    "a page has only its own label",
    [...(await labelsOf(() => getTopic("tag", "earthing"))).labels],
    ["post-tag:earthing"],
  );

  /* saving an article */
  const [post] = await prisma.post.findMany({
    where: { tags: { has: "Earthing" } },
    orderBy: { slug: "asc" },
  });
  const saved = await refreshed(async () =>
    savePost({}, await formOf(post.id, { excerpt: "Another summary for it." })),
  );
  check("saved", saved.result.ok, saved.result);
  is(
    "refreshes its own category and tags only",
    topicTags(saved.tags),
    [
      ...post.tags.map((t) => topicPath("tag", t)?.slice(6).replace("/", ":")),
      topicPath("category", post.category)?.slice(6).replace("/", ":"),
    ]
      .map((t) => `post-${t}`)
      .sort(),
  );
  const moved = await refreshed(async () =>
    savePost(
      {},
      await formOf(post.id, {
        category: "electrical  safety",
        tags: "earthing, Brand new",
      }),
    ),
  );
  check("moved", moved.result.ok, moved.result);
  const now = await prisma.post.findUniqueOrThrow({ where: { id: post.id } });
  is(
    "takes the spelling in use",
    [now.category, now.tags],
    ["Electrical safety", ["Earthing", "Brand new"]],
  );
  check(
    "refreshes what it left and what it joined",
    moved.tags.includes("post-tag:brand-new") &&
      post.tags.every((t) =>
        moved.tags.includes(
          `post-${topicPath("tag", t)?.slice(6).replace("/", ":")}`,
        ),
      ),
    moved.tags,
  );

  /* a draft */
  const off = await refreshed(() => showPost(post.id, false));
  check("taking it off refreshes its topics", topicTags(off.tags).length > 2);
  is(
    "its new tag has no page any more",
    await getTopic("tag", "brand-new"),
    null,
  );
  const draft = await refreshed(async () =>
    savePost(
      {},
      await formOf(post.id, { title: "A title still in the works" }),
    ),
  );
  check("draft saved", draft.result.ok, draft.result);
  is("a draft refreshes nothing on the website", draft.tags, []);
  const row = (await listTopics()).rows.find((r) => r.name === "Brand new");
  is("the back office still lists it", [row?.articles, row?.live], [1, 0]);
  await showPost(post.id, true);

  /* rename */
  const before = await prisma.post.findMany({
    where: { category: "Buying guide" },
  });
  const renamed = await refreshed(() =>
    renameTopic("category", "Buying guide", "  Buying   guides "),
  );
  is("renamed", renamed.result.name, "Buying guides");
  is(
    "on every article",
    [
      await prisma.post.count({ where: { category: "Buying guides" } }),
      await prisma.post.count({ where: { category: "Buying guide" } }),
    ],
    [before.length, 0],
  );
  check(
    "refreshes both addresses and the articles",
    renamed.tags.includes("post-category:buying-guide") &&
      renamed.tags.includes("post-category:buying-guides") &&
      before.every((p) => renamed.tags.includes(`post:${p.slug}`)),
    renamed.tags,
  );
  check(
    "but no product page",
    !renamed.tags.some((t) => t.startsWith("post-card:")),
    renamed.tags,
  );
  check(
    "an article open elsewhere can't undo it",
    (
      await save(
        savePost(
          {},
          form({
            id: before[0].id,
            title: before[0].title,
            slug: before[0].slug,
            excerpt: before[0].excerpt,
            category: "Buying guide",
            author: before[0].author,
            tags: "",
            coverImage: before[0].coverImage,
            publishedAt: "",
            body: JSON.stringify(before[0].body),
            updatedAt: before[0].updatedAt.toISOString(),
            intent: "save",
          }),
        ),
      )
    ).error?.includes("Someone else"),
  );

  /* merge */
  const count = (name: string) =>
    prisma.post.count({ where: { tags: { has: name } } });
  const both = await bySlug(before[0].slug);
  await prisma.post.update({
    where: { id: both.id },
    data: { tags: ["Fluke", "Fluke meters", "Safety"] },
  });
  const fluke = await count("Fluke");
  is(
    "merged into the spelling in use",
    (await renameTopic("tag", "Fluke meters", "FLUKE")).name,
    "Fluke",
  );
  is(
    "an article with both keeps one, in its order",
    (await bySlug(both.slug)).tags,
    ["Fluke", "Safety"],
  );
  is(
    "the count is right",
    [await count("Fluke"), await count("Fluke meters")],
    [fluke, 0],
  );

  /* what can't be */
  const error = async (...a: Parameters<typeof renameTopic>) =>
    Boolean((await renameTopic(...a)).error);
  is(
    "refused: empty, too long, a comma, the same, gone, not a kind",
    [
      await error("tag", "Fluke", "  "),
      await error("tag", "Fluke", "x".repeat(31)),
      await error("tag", "Fluke", "a, b"),
      await error("tag", "Fluke", "Fluke"),
      await error("tag", "Never there", "Something"),
      await error("title" as "tag", "Fluke", "Something"),
    ],
    [true, true, true, true, true, true],
  );

  /* remove: admins only */
  who.role = "STAFF";
  is("staff can't remove", (await save(removeTag("Fluke"))).error, "NOT ADMIN");
  check(
    "staff can rename",
    !(await renameTopic("tag", "Fluke", "Fluke tools")).error,
  );
  who.role = "ADMIN";
  const gone = await refreshed(() => removeTag("Fluke tools"));
  check(
    "removed",
    !gone.result.error && gone.tags.includes("post-tag:fluke-tools"),
  );
  is("from every article", await count("Fluke tools"), 0);

  /* deleting an article */
  const last = await refreshed(() => deletePost(post.id, true));
  check(
    "deleting refreshes its topics",
    last.tags.includes("post-tag:brand-new"),
  );
});
