// src/lib/content/article-copy.ts
// An article that's being written and isn't saved yet, kept in the browser every few seconds.
// So nothing is lost when the window closes, and the database is only used for real saves.
// The preview reads it too, and follows along while you write. Browser only.
import {
  emptyDoc,
  type RichDoc,
  sanitizeDoc,
  withoutEmptyEnd,
} from "./rich-text";

/** The boxes of the article form. */
const FIELDS = [
  "title",
  "slug",
  "excerpt",
  "category",
  "tags",
  "author",
  "coverImage",
  "publishedAt",
  "body",
] as const;
type Fields = Record<(typeof FIELDS)[number], string>;

export type ArticleCopy = {
  /** When it was kept. */
  at: number;
  /** The save it started from. */
  base: string | null;
  fields: Fields;
  /** Photos uploaded since that save. */
  uploads: string[];
};

export type ArticleValues = {
  title: string;
  slug: string;
  excerpt: string;
  category: string;
  tags: string[];
  author: string;
  coverImage: string;
  /** YYYY-MM-DD, or empty. */
  publishedAt: string;
  body: RichDoc;
};

/** What the form starts with: the article as it's saved, or nothing. */
export const startValues = (post?: {
  title: string;
  slug: string;
  excerpt: string;
  category: string;
  tags: string[];
  author: string;
  coverImage: string | null;
  publishedAt: string | null;
  body: RichDoc;
}): ArticleValues => ({
  title: post?.title ?? "",
  slug: post?.slug ?? "",
  excerpt: post?.excerpt ?? "",
  category: post?.category ?? "",
  tags: post?.tags ?? [],
  author: post?.author ?? "SIRC Engineering",
  coverImage: post?.coverImage ?? "",
  publishedAt: post?.publishedAt ?? "",
  body: post?.body ?? emptyDoc(),
});

/** One for each article, and one for the article that's new. */
export const copyKey = (id?: string) => `sirc-article:${id ?? "new"}`;

export function parseCopy(text: string | null): ArticleCopy | null {
  try {
    const copy = JSON.parse(text ?? "null");
    return copy && typeof copy.fields?.body === "string" ? copy : null;
  } catch {
    return null;
  }
}

/** Storage can be full or switched off; writing then goes on without a copy. */
const quietly = <T>(work: () => T) => {
  try {
    return work();
  } catch {
    return null;
  }
};
export const readCopy = (id?: string) =>
  parseCopy(quietly(() => localStorage.getItem(copyKey(id))));
export const dropCopy = (id?: string) =>
  quietly(() => localStorage.removeItem(copyKey(id)));
/** Whether it worked. */
export const keepCopy = (id: string | undefined, copy: ArticleCopy) =>
  quietly(() => {
    localStorage.setItem(copyKey(id), JSON.stringify(copy));
    return true;
  }) ?? false;

/**
 * Other tabs with the same article hear that it was saved, so they don't go on with the text
 * from before. For one that was new, `news` is the id it got.
 */
export const tellSaved = (id: string | undefined, news = "") =>
  quietly(() => {
    const others = new BroadcastChannel(copyKey(id));
    others.postMessage(news);
    others.close();
  });
export function hearSaved(
  id: string | undefined,
  hear: (news: string) => void,
) {
  const others = quietly(() => new BroadcastChannel(copyKey(id)));
  if (others) others.onmessage = (e) => hear(String(e.data));
  return () => others?.close();
}

export const fieldsOf = (form: FormData) =>
  Object.fromEntries(
    FIELDS.map((name) => [name, String(form.get(name) ?? "")]),
  ) as Fields;

export const tagsOf = (text: string) => [
  ...new Set(
    text
      .split(",")
      .map((t) => t.trim().replace(/\s+/g, " "))
      .filter(Boolean),
  ),
];

export function valuesOf({ tags, body, ...rest }: Fields): ArticleValues {
  let doc: unknown = null;
  try {
    doc = JSON.parse(body);
  } catch {
    // An unreadable text shows as an empty one
  }
  return { ...rest, tags: tagsOf(tags), body: sanitizeDoc(doc) };
}

/** Whether a copy says something the saved article doesn't. */
export function differs(copy: ArticleCopy, saved: ArticleValues) {
  const text = (v: ArticleValues) =>
    JSON.stringify([
      ...[v.title, v.slug, v.excerpt, v.category, v.author].map((t) =>
        t.trim(),
      ),
      v.coverImage,
      v.publishedAt,
      v.tags,
      withoutEmptyEnd(sanitizeDoc(v.body)),
    ]);
  return text(valuesOf(copy.fields)) !== text(saved);
}
