// src/lib/content/rich-text.ts
// The rich text written in the back-office editor (Tiptap / ProseMirror JSON), and the
// rules for what may be stored. Shared by the editor, the save actions and the renderer.

export type RichMark = { type: string; attrs?: Record<string, unknown> };
export type RichNode = {
  type: string;
  attrs?: Record<string, unknown>;
  content?: RichNode[];
  marks?: RichMark[];
  text?: string;
};
export type RichDoc = { type: "doc"; content: RichNode[] };

export const emptyDoc = (): RichDoc => ({
  type: "doc",
  content: [{ type: "paragraph" }],
});

/** Links may go to web pages, email, phone or pages on this site. */
export const isSafeHref = (href: unknown): href is string =>
  typeof href === "string" &&
  href.length <= 500 &&
  (/^https?:\/\/\S+$/i.test(href) ||
    /^(mailto|tel):\S+$/i.test(href) ||
    /^\/(?!\/)\S*$/.test(href) ||
    /^#[\w-]+$/.test(href));

const isImageSrc = (src: unknown): src is string =>
  typeof src === "string" && src.length <= 500 && /^https:\/\/\S+$/i.test(src);

const BLOCKS = new Set([
  "paragraph",
  "heading",
  "bulletList",
  "orderedList",
  "listItem",
  "blockquote",
  "horizontalRule",
  "hardBreak",
  "image",
  "codeBlock",
  "text",
]);
const MARKS = new Set([
  "bold",
  "italic",
  "underline",
  "strike",
  "code",
  "link",
]);

const str = (v: unknown, max: number) =>
  typeof v === "string" ? v.slice(0, max) : "";

function cleanMarks(marks: unknown): RichMark[] | undefined {
  if (!Array.isArray(marks)) return undefined;
  const out: RichMark[] = [];
  for (const m of marks) {
    const type = (m as RichMark)?.type;
    if (!MARKS.has(type)) continue;
    if (type === "link") {
      const href = (m as RichMark).attrs?.href;
      if (isSafeHref(href)) out.push({ type, attrs: { href } });
    } else out.push({ type });
  }
  return out.length ? out : undefined;
}

function cleanNode(raw: unknown, depth: number): RichNode | null {
  if (!raw || typeof raw !== "object" || depth > 12) return null;
  const n = raw as RichNode;
  // Anything else (e.g. tables pasted from another editor) is dropped
  if (!BLOCKS.has(n.type)) return null;
  if (n.type === "text") {
    const text = str(n.text, 20_000);
    if (!text) return null;
    const marks = cleanMarks(n.marks);
    return marks ? { type: "text", text, marks } : { type: "text", text };
  }
  const node: RichNode = { type: n.type };
  if (n.type === "heading") {
    const level = Number(n.attrs?.level);
    node.attrs = { level: level === 3 || level === 4 ? level : 2 };
  } else if (n.type === "orderedList") {
    const start = Number(n.attrs?.start);
    if (Number.isInteger(start) && start > 1 && start < 1000)
      node.attrs = { start };
  } else if (n.type === "image") {
    const src = n.attrs?.src;
    if (!isImageSrc(src)) return null;
    node.attrs = {
      src,
      alt: str(n.attrs?.alt, 200),
      title: str(n.attrs?.title, 200),
    };
    return node;
  } else if (n.type === "horizontalRule" || n.type === "hardBreak") {
    return node;
  }
  if (Array.isArray(n.content)) {
    const content = n.content
      .map((c) => cleanNode(c, depth + 1))
      .filter((c): c is RichNode => c !== null);
    if (content.length) node.content = content;
  }
  return node;
}

/** Keeps only the nodes, marks and links the site knows how to show safely. */
export function sanitizeDoc(raw: unknown): RichDoc {
  const content =
    raw && typeof raw === "object" && Array.isArray((raw as RichDoc).content)
      ? (raw as RichDoc).content
          .map((c) => cleanNode(c, 0))
          .filter((c): c is RichNode => c !== null)
      : [];
  return {
    type: "doc",
    content: content.length ? content : emptyDoc().content,
  };
}

/** All the text, for word counts and search snippets. */
export function plainText(doc: RichDoc | RichNode): string {
  const parts: string[] = [];
  const walk = (n: RichNode) => {
    if (n.text) parts.push(n.text);
    for (const c of n.content ?? []) walk(c);
    if (n.type !== "text") parts.push(" ");
  };
  walk(doc as RichNode);
  return parts.join("").replace(/\s+/g, " ").trim();
}

/** About 200 words a minute; at least 1. */
export const readMinutesOf = (doc: RichDoc) =>
  Math.max(
    1,
    Math.round(plainText(doc).split(" ").filter(Boolean).length / 200),
  );

/** The main headings, for a table of contents (the renderer gives each one its id). */
export const headingsOf = (doc: RichDoc): string[] =>
  doc.content
    .filter((n) => n.type === "heading" && n.attrs?.level === 2)
    .map((n) => plainText(n))
    .filter(Boolean);

/** Every image in the document. */
export function imagesOf(doc: RichDoc | RichNode): string[] {
  const out: string[] = [];
  const walk = (n: RichNode) => {
    if (n.type === "image" && typeof n.attrs?.src === "string")
      out.push(n.attrs.src);
    for (const c of n.content ?? []) walk(c);
  };
  walk(doc as RichNode);
  return out;
}

/** True when the editor holds nothing but empty paragraphs. */
export const isEmptyDoc = (doc: RichDoc) =>
  plainText(doc) === "" && imagesOf(doc).length === 0;

export type TextQuestion = { question: string; answer: RichDoc };

/**
 * Takes the questions and answers out of a text: under a heading such as "Common questions",
 * each H3 is a question and what follows it the answer. `body` is everything else.
 */
export function splitQuestions(doc: RichDoc): {
  body: RichDoc;
  questions: TextQuestion[];
} {
  const body: RichNode[] = [];
  const questions: TextQuestion[] = [];
  let inside = false;
  for (const node of doc.content) {
    if (node.type === "heading" && node.attrs?.level !== 3) {
      inside = /question/i.test(plainText(node));
      if (!inside) body.push(node);
    } else if (inside && node.type === "heading") {
      questions.push({
        question: plainText(node),
        answer: { type: "doc", content: [] },
      });
    } else if (inside && questions.length) {
      questions[questions.length - 1].answer.content.push(node);
    } else body.push(node);
  }
  return { body: { type: "doc", content: body }, questions };
}

/** Slugs of the products a text links to (/product/…), in reading order. */
export function linkedProducts(doc: RichDoc): string[] {
  const slugs = new Set<string>();
  const walk = (node: RichNode) => {
    for (const mark of node.marks ?? []) {
      const slug = /^\/product\/([a-z0-9-]+)/.exec(
        String(mark.attrs?.href ?? ""),
      )?.[1];
      if (slug) slugs.add(slug);
    }
    node.content?.forEach(walk);
  };
  doc.content.forEach(walk);
  return [...slugs];
}
