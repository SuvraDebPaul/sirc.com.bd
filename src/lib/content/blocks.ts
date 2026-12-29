// src/lib/content/blocks.ts
// The blocks an article can have besides plain text: what each one stores and what may stand in
// what. The editor builds its blocks from this, and a save lets nothing else through, so the
// two always agree. How a block looks is in components/content/blocks.
import { type GalleryPhoto, sanitizePhotos } from "./photos";
import { isSafeHref } from "./safe-urls";

export const TONES = ["grey", "red", "dark", "line"] as const;
export const LAYOUTS = ["1-1", "1-2", "2-1", "1-1-1"] as const;
export const NOTICES = ["tip", "note", "warning"] as const;
export const SPACES = ["medium", "small", "large"] as const;
/** Colours for words. The first is what a new one gets. */
export const COLOURS = ["red", "grey", "black"] as const;
export const HIGHLIGHTS = ["yellow", "red"] as const;
/** Where a line stands when it isn't at the start. */
export const ALIGNS = ["center", "right"] as const;
export const PHOTO_SIZES = ["full", "medium", "small"] as const;
/** Photos in one gallery. */
export const MAX_PHOTOS = 24;

const oneOf =
  <T extends string>(all: readonly T[]) =>
  (v: unknown): T =>
    all.includes(v as T) ? (v as T) : all[0];
const text =
  (max: number, start = "") =>
  (v: unknown) =>
    typeof v === "string" ? v.slice(0, max) : start;
const link = (v: unknown) => (isSafeHref(v) ? v : "");
const matching = (pattern: RegExp) => (v: unknown) =>
  typeof v === "string" && pattern.test(v) ? v : "";
const slug = matching(/^[a-z0-9-]{1,200}$/);

/** What a block stores besides the text in it. Reading nothing gives what a new one starts with. */
const STORED = {
  /** `room` is what's kept free around what's in it. */
  section: { tone: oneOf(TONES), room: oneOf(SPACES) },
  space: { size: oneOf(SPACES) },
  columns: { layout: oneOf(LAYOUTS), align: oneOf(["top", "center"]) },
  gallery: {
    photos: (v: unknown): GalleryPhoto[] => sanitizePhotos(v, MAX_PHOTOS),
    across: oneOf(["3", "2", "4"]),
  },
  video: { id: matching(/^[\w-]{11}$/), title: text(160) },
  button: {
    label: text(60, "Learn more"),
    href: link,
    look: oneOf(["solid", "outline"]),
    align: oneOf(["left", "center"]),
  },
  notice: { kind: oneOf(NOTICES), title: text(80) },
  product: { slug },
  quotation: {
    title: text(120, "Need a price for this?"),
    text: text(
      300,
      "Tell us the instrument and quantity, and get a written quotation.",
    ),
    label: text(60, "Request a quotation"),
    look: oneOf(["dark", "light"]),
    product: slug,
  },
} as const;

export type BlockType = keyof typeof STORED;
export type BlockAttrs<T extends BlockType> = {
  -readonly [K in keyof (typeof STORED)[T]]: (typeof STORED)[T][K] extends (
    v: unknown,
  ) => infer R
    ? R
    : never;
};

const isBlock = (type: string): type is BlockType =>
  Object.hasOwn(STORED, type);

export function blockAttrs<T extends BlockType>(
  type: T,
  raw?: Record<string, unknown> | null,
) {
  return Object.fromEntries(
    Object.entries(STORED[type]).map(([key, read]) => [key, read(raw?.[key])]),
  ) as BlockAttrs<T>;
}
/** The same for any node; undefined for one that stores nothing of its own. */
export const storedOf = (type: string, raw?: Record<string, unknown>) =>
  isBlock(type) ? blockAttrs(type, raw) : undefined;

/* ------------------------------------------------------ what stands in what */

const INLINE = ["text", "hardBreak"];
const LINES = ["paragraph", "bulletList", "orderedList", "taskList"];
const TEXT = [
  ...LINES,
  "heading",
  "blockquote",
  "codeBlock",
  "horizontalRule",
  "image",
];
const BOXES = [
  "gallery",
  "video",
  "table",
  "button",
  "notice",
  "faq",
  "product",
  "quotation",
  "space",
];

/** The first one is what an empty block gets. */
export const INSIDE: Record<string, readonly string[]> = {
  doc: [...TEXT, ...BOXES, "columns", "section"],
  section: [...TEXT, ...BOXES, "columns"],
  columns: ["column"],
  column: [...TEXT, ...BOXES],
  notice: LINES,
  faq: ["faqItem"],
  faqItem: ["faqQuestion", "faqAnswer"],
  faqQuestion: ["text"],
  faqAnswer: [...LINES, "image"],
  table: ["tableRow"],
  tableRow: ["tableCell", "tableHeader"],
  tableCell: LINES,
  tableHeader: LINES,
  paragraph: INLINE,
  heading: INLINE,
  bulletList: ["listItem"],
  orderedList: ["listItem"],
  listItem: TEXT,
  taskList: ["taskItem"],
  taskItem: ["paragraph"],
  blockquote: TEXT,
  codeBlock: ["text"],
};

/** Blocks other blocks can be added to. */
export const HOSTS = ["doc", "section", "column"];

/** How many columns a layout has. */
export const columnsIn = (layout: string) => layout.split("-").length;

/** The id in a link to a YouTube video, or the id itself. */
export function youtubeId(link: string) {
  const id =
    /^(?:https?:\/\/)?(?:www\.|m\.|music\.)?(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:(?:embed|shorts|live|v)\/|watch\?(?:\S*&)?v=))([\w-]{11})(?![\w-])/i.exec(
      link.trim(),
    )?.[1] ?? link.trim();
  return blockAttrs("video", { id }).id;
}
