// tests/website/writer.test.ts
// The writing screen of the blog: what it starts with, the copy of unsaved work the browser
// keeps, and that opening and saving an article changes nothing by itself.
import { tags } from "next/cache";
import { toSlug } from "@/config/site";
import { savePost } from "@/lib/admin/website/post-actions";
import { getPostForEdit, listPosts } from "@/lib/admin/website/posts";
import { topicSuggestions } from "@/lib/admin/website/topics";
import {
  type ArticleCopy,
  type ArticleValues,
  copyKey,
  differs,
  dropCopy,
  fieldsOf,
  keepCopy,
  parseCopy,
  readCopy,
  startValues,
  valuesOf,
} from "@/lib/content/article-copy";
import { getPublishedPost } from "@/lib/content/posts";
import { withoutEmptyEnd } from "@/lib/content/rich-text";
import { prisma } from "@/lib/prisma";
import { check, form, is, save, test } from "../helpers";

const labels = tags as unknown as Set<string>;

/** The browser's storage. */
const kept = new Map<string, string>();
let full = false;
Object.assign(globalThis, {
  localStorage: {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => {
      if (full) throw new Error("QuotaExceededError");
      kept.set(key, value);
    },
    removeItem: (key: string) => kept.delete(key),
  },
});

/** The form as the screen sends it. */
const formOf = (v: ArticleValues, more: Record<string, string> = {}) =>
  form({
    ...v,
    tags: v.tags.join(", "),
    body: JSON.stringify(v.body),
    ...more,
  });
const copyOf = (v: ArticleValues, more: Partial<ArticleCopy> = {}) => ({
  at: 1,
  base: null,
  fields: fieldsOf(formOf(v)),
  uploads: [],
  ...more,
});
const line = (text: string) => ({
  type: "paragraph",
  ...(text ? { content: [{ type: "text", text }] } : {}),
});

test(async () => {
  /* ------------------------------------------------ the copy in the browser */
  const { rows } = await listPosts();
  const posts = await Promise.all(rows.map((r) => getPostForEdit(r.id)));
  is("every article opens", posts.filter(Boolean).length, rows.length);
  const changed = posts.filter((p) => {
    const start = startValues(p ?? undefined);
    return differs(copyOf(start), start);
  });
  is(
    "an article that's only opened has no changes",
    changed.map((p) => p?.slug),
    [],
  );

  const post = posts.find((p) => p?.status === "PUBLISHED");
  if (!post) throw new Error("no article");
  const start = startValues(post);
  const body = {
    ...start.body,
    content: [...start.body.content, line("One more thing.")],
  };
  const edits: Partial<ArticleValues>[] = [
    { title: "Another title" },
    { slug: "another-address" },
    { excerpt: "Another summary, long enough to publish." },
    { category: "Another category" },
    { tags: [...start.tags, "Another tag"] },
    { tags: [] },
    { author: "Another author" },
    { coverImage: "https://example.com/another.jpg" },
    { publishedAt: "2026-01-02" },
    { body },
  ];
  for (const edit of edits)
    check(
      `a change is noticed: ${Object.keys(edit)}`,
      differs(copyOf({ ...start, ...edit }), start),
    );
  is(
    "spaces and empty lines at the end aren't a change",
    differs(
      copyOf({
        ...start,
        title: `${start.title}  `,
        body: {
          ...start.body,
          content: [...start.body.content, line(""), line("")],
        },
      }),
      start,
    ),
    false,
  );
  is(
    "a new article nobody wrote in has no changes",
    differs(copyOf(startValues()), startValues()),
    false,
  );

  const copy = copyOf({ ...start, title: "Unsaved title", body }, { at: 5 });
  is("kept", keepCopy(post.id, copy), true);
  is("read back", readCopy(post.id), copy);
  is("not the new article's", readCopy(), null);
  is("its text comes back", valuesOf(copy.fields).body, body);
  is("its tags come back", valuesOf(copy.fields).tags, start.tags);
  keepCopy(undefined, copy);
  is("both kept", [...kept.keys()], [copyKey(post.id), copyKey()]);
  dropCopy();
  is("only the new one's dropped", [...kept.keys()], [copyKey(post.id)]);
  full = true;
  is("no room: says so", keepCopy(post.id, copy), false);
  full = false;
  for (const broken of [null, "", "{", "null", "5", '{"fields":{}}', "[]"])
    is(`unreadable copy: ${broken}`, parseCopy(broken), null);
  is(
    "an unreadable text is an empty one",
    valuesOf({ ...copy.fields, body: "{" }).body,
    startValues().body,
  );
  const unsafe = JSON.stringify({
    type: "doc",
    content: [{ type: "script", content: [] }, line("Safe")],
  });
  is(
    "only what the website shows comes out of a copy",
    valuesOf({ ...copy.fields, body: unsafe }).body.content,
    [line("Safe")],
  );

  is(
    "empty lines at the end go",
    withoutEmptyEnd({ content: [line("a"), line("")] }),
    {
      content: [line("a")],
    },
  );
  is("one empty line stays", withoutEmptyEnd({ content: [line("")] }), {
    content: [line("")],
  });

  /* ----------------------------------------------------------------- saving */
  const saved = await save(
    savePost(
      {},
      formOf(start, {
        id: post.id,
        intent: "save",
        updatedAt: post.updatedAt.toISOString(),
      }),
    ),
  );
  check("saved as it was", saved.ok && !saved.error, saved);
  const again = startValues((await getPostForEdit(post.id)) ?? undefined);
  is("nothing changed", again, start);

  // Someone else saved it meanwhile: unsaved work doesn't go over that unnoticed
  const late = await save(
    savePost(
      {},
      formOf(
        { ...start, title: "Written on another computer" },
        {
          id: post.id,
          intent: "save",
          updatedAt: post.updatedAt.toISOString(),
        },
      ),
    ),
  );
  check("saved from an older version: refused", late.error, late);

  /* ----------------------------------------------- what's made again of it */
  // Each page made again counts for Vercel's free plan, and 58 others list the articles
  const refreshed = async (edit: Partial<ArticleValues>) => {
    const at = await getPostForEdit(post.id);
    labels.clear();
    const done = await save(
      savePost(
        {},
        formOf(
          { ...startValues(at ?? undefined), ...edit },
          {
            id: post.id,
            intent: "save",
            updatedAt: at?.updatedAt.toISOString() ?? "",
          },
        ),
      ),
    );
    check(`saved: ${Object.keys(edit)}`, done.ok, done);
    return [...labels].sort();
  };
  const own = `post:${post.slug}`;
  is(
    "a corrected text: only its own page",
    await refreshed({
      body: { ...start.body, content: [line("Hi."), ...start.body.content] },
    }),
    [own],
  );
  const lists: [string, Partial<ArticleValues>][] = [
    ["title", { title: "Another title for it" }],
    ["summary", { excerpt: "Another summary, long enough to publish." }],
    ["author", { author: "Another author" }],
    ["cover", { coverImage: "https://example.com/another.jpg" }],
    ["date", { publishedAt: "2026-01-02" }],
    ["reading time", { body: { ...start.body, content: [line("Short.")] } }],
  ];
  for (const [what, edit] of lists) {
    const all = await refreshed(edit);
    check(
      `another ${what}: the lists too`,
      all.includes(own) &&
        all.includes("posts") &&
        all.some((l) => l.startsWith("post-category:")),
      all,
    );
  }
  const moved = await refreshed({ category: "Somewhere else" });
  check(
    "another category: the pages of both",
    moved.includes("post-category:somewhere-else") &&
      moved.includes(`post-category:${toSlug(start.category)}`),
    moved,
  );
  await refreshed(start);

  // Every look and a checklist, the way the editor hands them over
  const words = (text: string, ...marks: object[]) => ({
    type: "text",
    text,
    ...(marks.length ? { marks } : {}),
  });
  const looks = {
    type: "doc",
    content: [
      {
        type: "paragraph",
        attrs: { align: "right" },
        content: [
          words("H"),
          words("2", { type: "subscript" }),
          words("O", { type: "superscript" }),
          words(" red ⚠️", { type: "colour", attrs: { tone: "red" } }),
          words(" marked", { type: "highlight", attrs: { tone: "yellow" } }),
        ],
      },
      {
        type: "taskList",
        content: [true, false].map((checked) => ({
          type: "taskItem",
          attrs: { checked },
          content: [{ ...line(`Ticked: ${checked}`), attrs: { align: null } }],
        })),
      },
    ],
  };
  const now = await getPostForEdit(post.id);
  const dressed = await save(
    savePost(
      {},
      formOf(start, {
        id: post.id,
        intent: "save",
        updatedAt: now?.updatedAt.toISOString() ?? "",
        body: JSON.stringify(looks),
      }),
    ),
  );
  check("saved with every look", dressed.ok, dressed);
  const reopened = startValues((await getPostForEdit(post.id)) ?? undefined);
  is(
    "opened again it's the same text",
    differs(
      {
        ...copyOf(reopened),
        fields: { ...copyOf(reopened).fields, body: JSON.stringify(looks) },
      },
      reopened,
    ),
    false,
  );
  is(
    "visitors get the same",
    (await getPublishedPost(post.slug))?.body,
    reopened.body,
  );
  check(
    "with its looks",
    ["subscript", "superscript", "colour", "highlight", "checked"].every((w) =>
      JSON.stringify(reopened.body).includes(`"${w}"`),
    ),
    reopened.body,
  );

  const fresh = await save(
    savePost(
      {},
      formOf(
        { ...startValues(), title: "A first draft", category: "Buying guide" },
        { intent: "save" },
      ),
    ),
  );
  check("a new draft", fresh.to?.includes("created=1"), fresh);
  const seen = await save(
    savePost(
      {},
      formOf(
        { ...startValues(), title: "Made visually", category: "Buying guide" },
        { intent: "save", screen: "visual" },
      ),
    ),
  );
  check(
    "one made visually stays on that screen",
    /^\/admin\/posts\/[\w-]{36}\/visual\?created=1$/.test(seen.to ?? ""),
    seen,
  );
  const draft = await prisma.post.findFirstOrThrow({
    where: { title: "A first draft" },
  });
  is(
    "is a draft at the address made from its title",
    [draft.status, draft.slug, draft.author],
    ["DRAFT", "a-first-draft", "SIRC Engineering"],
  );

  /* ------------------------------------------------------------ suggestions */
  const names = await topicSuggestions();
  is(
    "categories by name",
    names.category,
    names.category.toSorted((a, b) => (a < b ? -1 : 1)),
  );
  const all = await prisma.post.findMany({ select: { tags: true } });
  const uses = (tag: string) => all.filter((p) => p.tags.includes(tag)).length;
  is(
    "tags, the most used first",
    names.tag.map(uses),
    names.tag.map(uses).toSorted((a, b) => b - a),
  );
  is("each once", new Set(names.tag).size, names.tag.length);
});
