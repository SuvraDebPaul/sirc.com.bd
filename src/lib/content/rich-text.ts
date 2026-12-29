// src/lib/content/rich-text.ts
// The rich text written in the back-office editor (Tiptap / ProseMirror JSON), and the
// rules for what may be stored. Shared by the editor, the save actions and the renderer.
// What the blocks of an article store, and where they may stand, is in blocks.ts.
import { toSlug } from "@/config/site";
import {
  ALIGNS,
  type BlockAttrs,
  type BlockType,
  COLOURS,
  columnsIn,
  HIGHLIGHTS,
  INSIDE,
  LAYOUTS,
  PHOTO_SIZES,
  storedOf,
} from "./blocks";
import { isImageSrc, isSafeHref } from "./safe-urls";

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

const MARKS = new Set([
  "bold",
  "italic",
  "underline",
  "strike",
  "code",
  "link",
  "subscript",
  "superscript",
]);
/** Those that come in a few fixed colours. */
const TONED: Record<string, readonly string[]> = {
  colour: COLOURS,
  highlight: HIGHLIGHTS,
};

const str = (v: unknown, max: number) =>
  typeof v === "string" ? v.slice(0, max) : "";

function cleanMarks(marks: unknown): RichMark[] | undefined {
  if (!Array.isArray(marks)) return undefined;
  const out: RichMark[] = [];
  for (const m of marks) {
    const type = (m as RichMark)?.type;
    if (Object.hasOwn(TONED, type)) {
      const tone = TONED[type].find((t) => t === m.attrs?.tone);
      if (tone) out.push({ type, attrs: { tone } });
      continue;
    }
    if (!MARKS.has(type)) continue;
    if (type === "link") {
      const href = (m as RichMark).attrs?.href;
      if (isSafeHref(href)) out.push({ type, attrs: { href } });
    } else out.push({ type });
  }
  return out.length ? out : undefined;
}

const emptyLine = (): RichNode => ({ type: "paragraph" });

/** Columns come in twos and threes; the layout goes by how many there are. */
function cleanColumns(node: RichNode): RichNode {
  const columns = (node.content ?? []).slice(0, 3);
  while (columns.length < 2)
    columns.push({ type: "column", content: [emptyLine()] });
  const layout = node.attrs?.layout as (typeof LAYOUTS)[number];
  return {
    ...node,
    attrs: {
      ...node.attrs,
      layout:
        columnsIn(layout) === columns.length
          ? layout
          : LAYOUTS.find((l) => columnsIn(l) === columns.length),
    },
    content: columns,
  };
}

/** One question and one answer, in that order. */
function cleanQuestion(node: RichNode): RichNode {
  const part = (type: string) => node.content?.find((c) => c.type === type);
  return {
    type: node.type,
    content: [
      part("faqQuestion") ?? { type: "faqQuestion" },
      part("faqAnswer") ?? { type: "faqAnswer", content: [emptyLine()] },
    ],
  };
}

const span = (v: unknown) =>
  Number.isInteger(v) && Number(v) > 1 && Number(v) <= 20 ? Number(v) : 1;

/** Where a line stands; nothing for those at the start. */
export const alignOf = (n: RichNode) =>
  ALIGNS.find((align) => align === n.attrs?.align);
const aligned = (n: RichNode) => {
  const align = alignOf(n);
  return align ? { align } : undefined;
};

/** A numbered list whose items all start in bold ("**Testing.** …") is shown as steps. */
export const isStepList = (list: RichNode) =>
  (list.content ?? []).length > 1 &&
  (list.content ?? []).every((item) =>
    item.content?.[0]?.content?.[0]?.marks?.some((m) => m.type === "bold"),
  );

/** Words that look the same are one piece, as the editor has them. */
const joinWords = (content: RichNode[]) =>
  content.reduce<RichNode[]>((all, node) => {
    const last = all.at(-1);
    if (
      node.type === "text" &&
      last?.type === "text" &&
      JSON.stringify(last.marks) === JSON.stringify(node.marks)
    )
      all[all.length - 1] = { ...last, text: `${last.text}${node.text}` };
    else all.push(node);
    return all;
  }, []);

/** They're nothing by themselves. */
const NEVER_EMPTY = [
  "faq",
  "table",
  "tableRow",
  "bulletList",
  "orderedList",
  "taskList",
];

function cleanNode(raw: unknown, inside: string, depth = 0): RichNode | null {
  if (!raw || typeof raw !== "object" || depth > 20) return null;
  const n = raw as RichNode;
  // Anything else, or in a place where it can't be, is dropped
  if (!INSIDE[inside]?.includes(n.type)) return null;
  if (n.type === "text") {
    const text = str(n.text, 20_000);
    if (!text) return null;
    const marks = cleanMarks(n.marks);
    return marks ? { type: "text", text, marks } : { type: "text", text };
  }
  const node: RichNode = { type: n.type };
  const stored = storedOf(n.type, n.attrs);
  if (stored) node.attrs = stored;
  else if (n.type === "heading") {
    const level = Number(n.attrs?.level);
    node.attrs = {
      level: level === 3 || level === 4 ? level : 2,
      ...aligned(n),
    };
  } else if (n.type === "paragraph") {
    const attrs = aligned(n);
    if (attrs) node.attrs = attrs;
  } else if (n.type === "taskItem") {
    if (n.attrs?.checked === true) node.attrs = { checked: true };
  } else if (n.type === "orderedList") {
    const start = Number(n.attrs?.start);
    if (Number.isInteger(start) && start > 1 && start < 1000)
      node.attrs = { start };
  } else if (n.type === "image") {
    const src = n.attrs?.src;
    if (!isImageSrc(src)) return null;
    const size = PHOTO_SIZES.find((s) => s === n.attrs?.size);
    node.attrs = {
      src,
      alt: str(n.attrs?.alt, 200),
      title: str(n.attrs?.title, 200),
      ...(size && size !== "full" ? { size } : {}),
    };
  } else if (n.type === "tableCell" || n.type === "tableHeader")
    node.attrs = {
      colspan: span(n.attrs?.colspan),
      rowspan: span(n.attrs?.rowspan),
      ...aligned(n),
    };

  // Those without anything inside: a photo, a line, a product…
  const holds = INSIDE[n.type];
  if (!holds) return node;
  const content = joinWords(
    (Array.isArray(n.content) ? n.content : [])
      .map((c) => cleanNode(c, n.type, depth + 1))
      .filter((c): c is RichNode => c !== null),
  );
  if (content.length) node.content = content;
  else if (NEVER_EMPTY.includes(n.type)) return null;
  // The editor needs a line to write on
  else if (holds[0] === "paragraph" && n.type !== "listItem")
    node.content = [emptyLine()];
  if (n.type === "columns") return cleanColumns(node);
  if (n.type === "faqItem") return cleanQuestion(node);
  return node;
}

/** Keeps only the nodes, marks and links the site knows how to show safely. */
export function sanitizeDoc(raw: unknown): RichDoc {
  const content =
    raw && typeof raw === "object" && Array.isArray((raw as RichDoc).content)
      ? (raw as RichDoc).content
          .map((c) => cleanNode(c, "doc"))
          .filter((c): c is RichNode => c !== null)
      : [];
  return {
    type: "doc",
    content: content.length ? content : emptyDoc().content,
  };
}

/** Every node of a text, also those in other blocks, in reading order. */
function eachNode(doc: RichDoc | RichNode, visit: (node: RichNode) => void) {
  const walk = (n: RichNode) => {
    visit(n);
    n.content?.forEach(walk);
  };
  walk(doc as RichNode);
}

/** What every block of one kind stores. */
function storedIn<T extends BlockType>(doc: RichDoc | RichNode, type: T) {
  const found: BlockAttrs<T>[] = [];
  eachNode(doc, (n) => {
    if (n.type === type) found.push(storedOf(type, n.attrs) as BlockAttrs<T>);
  });
  return found;
}

/** Without the empty lines at the end, which the editor adds by itself. */
export function withoutEmptyEnd<T extends { content?: RichNode[] }>(doc: T): T {
  const content = [...(doc.content ?? [])];
  const blank = (n: RichNode) => n.type === "paragraph" && !n.content?.length;
  while (content.length > 1 && blank(content[content.length - 1]))
    content.pop();
  return { ...doc, content };
}

/** All the text, for word counts and search snippets. */
export function plainText(doc: RichDoc | RichNode): string {
  const parts: string[] = [];
  const walk = (n: RichNode) => {
    if (n.text) parts.push(n.text);
    // Words a block has in boxes of its own
    const own = storedOf(n.type, n.attrs);
    for (const key of ["title", "text", "label"])
      if (own && key in own) parts.push(` ${own[key as keyof typeof own]} `);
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

/**
 * What a link to each main heading ends with: its words, or "part-3" when those have no
 * English letters. Two with the same words get different ones.
 */
export function headingIds(doc: RichDoc): Map<RichNode, string> {
  const ids = new Map<RichNode, string>();
  const taken = new Set<string>();
  eachNode(doc, (n) => {
    if (n.type !== "heading" || n.attrs?.level !== 2 || !plainText(n)) return;
    const name = toSlug(plainText(n)) || `part-${ids.size + 1}`;
    let id = name;
    for (let again = 2; taken.has(id); again++) id = `${name}-${again}`;
    taken.add(id);
    ids.set(n, id);
  });
  return ids;
}

/** The main headings, for a table of contents. */
export const headingsOf = (doc: RichDoc) =>
  [...headingIds(doc)].map(([node, id]) => ({ id, text: plainText(node) }));

/** Every image in the document, also those in galleries. */
export function imagesOf(doc: RichDoc | RichNode): string[] {
  const found: string[] = [];
  eachNode(doc, (n) => {
    if (n.type === "image" && typeof n.attrs?.src === "string")
      found.push(n.attrs.src);
    if (n.type === "gallery")
      for (const g of storedIn(n, "gallery"))
        found.push(...g.photos.map((p) => p.url));
  });
  return found;
}

/** Slugs of the products shown in a text, with photo and price. */
export const shownProducts = (doc: RichDoc) => [
  ...new Set(
    storedIn(doc, "product")
      .map((p) => p.slug)
      .filter(Boolean),
  ),
];

/** True when a visitor would see nothing: only empty lines, or blocks not filled in yet. */
export const isEmptyDoc = (doc: RichDoc) =>
  plainText(doc) === "" &&
  !imagesOf(doc).length &&
  !shownProducts(doc).length &&
  !storedIn(doc, "video").some((v) => v.id);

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
    } else if (inside && !INSIDE.listItem.includes(node.type)) {
      // A block after the last answer isn't part of it
      inside = false;
      body.push(node);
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

/** Every question in a text with an answer: those above, and those in blocks of their own. */
export function questionsOf(doc: RichDoc): TextQuestion[] {
  const found: TextQuestion[] = [];
  eachNode(doc, (n) => {
    if (n.type !== "faqItem") return;
    const [question, answer] = n.content ?? [];
    found.push({
      question: question ? plainText(question) : "",
      answer: { type: "doc", content: answer?.content ?? [] },
    });
  });
  return [...splitQuestions(doc).questions, ...found].filter(
    (q) => q.question && plainText(q.answer),
  );
}

/** Slugs of the products a text or a button in it links to (/product/…), in reading order. */
export function linkedProducts(doc: RichDoc): string[] {
  const slugs = new Set<string>();
  const add = (href: unknown) => {
    const slug = /^\/product\/([a-z0-9-]+)/.exec(String(href ?? ""))?.[1];
    if (slug) slugs.add(slug);
  };
  eachNode(doc, (n) => {
    for (const mark of n.marks ?? []) add(mark.attrs?.href);
    if (n.type === "button") add(n.attrs?.href);
  });
  return [...slugs];
}
