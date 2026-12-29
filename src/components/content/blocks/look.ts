// src/components/content/blocks/look.ts
// How the blocks with text in them look: a coloured section, columns, a tip, questions and a
// table. The website and the editor both use these, so writers see what readers will. They go
// by the width of the text around them (@container), so they also fit in a narrow column.
import type {
  ALIGNS,
  BlockAttrs,
  COLOURS,
  HIGHLIGHTS,
} from "@/lib/content/blocks";
import { cn } from "@/lib/utils";

/** The parts of an article around its text, on the website and where it's changed visually. */
export const articleLook = {
  meta: "flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground",
  category:
    "rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary",
  title:
    "font-heading text-3xl leading-tight font-semibold tracking-tight text-foreground",
  excerpt: "text-lg leading-relaxed text-muted-foreground",
  author: "mt-4 text-sm text-muted-foreground",
  cover: "mt-8 max-w-3xl",
  text: "mt-8 max-w-3xl border-t pt-8",
  tags: "mt-10 flex max-w-3xl flex-wrap gap-2 border-t pt-6",
  tag: "block rounded-full border px-3 py-1 text-xs text-muted-foreground",
  contents: {
    box: "rounded-2xl border bg-card p-6",
    title: "font-heading text-sm font-semibold text-foreground",
    list: "mt-3 space-y-2 border-l text-sm",
    line: "-ml-px block border-l border-transparent pl-4 leading-snug text-muted-foreground",
  },
};

/**
 * Numbered steps in the editor. The website has its own elements for the circles and the line
 * between them (rich-text.tsx); here they're drawn beside the text, so it stays editable.
 */
export const stepsLook = cn(
  "!list-none !space-y-0 !pl-0",
  "[&>li]:relative [&>li]:pb-5 [&>li]:!pl-13 [&>li]:pt-1 [&>li]:[counter-increment:step] [&>li:last-child]:pb-0",
  "[&>li]:before:absolute [&>li]:before:top-0 [&>li]:before:left-0 [&>li]:before:grid [&>li]:before:size-9 [&>li]:before:place-items-center [&>li]:before:rounded-full [&>li]:before:bg-primary [&>li]:before:font-heading [&>li]:before:text-sm [&>li]:before:font-semibold [&>li]:before:text-primary-foreground [&>li]:before:tabular-nums [&>li]:before:content-[counter(step)]",
  "[&>li:not(:last-child)]:after:absolute [&>li]:after:top-9 [&>li]:after:bottom-0 [&>li]:after:left-[17px] [&>li]:after:w-px [&>li]:after:bg-border",
);

/** Colours for words. They're readable on a dark section too. */
export const colourLook: Record<(typeof COLOURS)[number], string> = {
  red: "text-primary",
  grey: "text-muted-foreground",
  black: "text-foreground",
};
export const highlightLook: Record<(typeof HIGHLIGHTS)[number], string> = {
  yellow:
    "rounded-sm bg-amber-200/80 box-decoration-clone px-0.5 dark:bg-amber-400/30",
  red: "rounded-sm bg-primary/15 box-decoration-clone px-0.5 dark:bg-primary/40",
};
export const alignLook: Record<(typeof ALIGNS)[number], string> = {
  center: "text-center",
  right: "text-right",
};

/** Boxes to tick, for "before you start" lists. */
export const checkLook = {
  list: "space-y-2",
  item: "flex items-start gap-3",
  box: "mt-[0.28em] size-[1.05em] shrink-0 cursor-pointer accent-primary",
};

/** Room above and below a block that isn't text. */
export const SPACE = "my-8";

/** A block at the edge of a section or column stands against it. */
const EDGES =
  "[&>:first-child]:mt-0 [&>:last-child]:mb-0 [&>:is(h2,h3,h4):first-child]:pt-0";

const TONE: Record<BlockAttrs<"section">["tone"], string> = {
  grey: "bg-muted/70",
  red: "bg-primary/[0.06]",
  // The same dark as the website's footer
  dark: "dark bg-background text-foreground/85",
  line: "border bg-card",
};
const ROOM: Record<BlockAttrs<"section">["room"], string> = {
  small: "p-4 @lg:p-5",
  medium: "p-5 @lg:p-8",
  large: "px-5 py-10 @lg:px-10 @lg:py-16",
};
export const sectionLook = ({ tone, room }: BlockAttrs<"section">) =>
  `${SPACE} ${EDGES} space-y-5 rounded-2xl ${ROOM[room]} ${TONE[tone]}`;

/** Empty room between two blocks, besides what's always between them. */
export const spaceLook: Record<BlockAttrs<"space">["size"], string> = {
  small: "h-3",
  medium: "h-10",
  large: "h-20",
};

const LAYOUT: Record<BlockAttrs<"columns">["layout"], string> = {
  "1-1": "@lg:grid-cols-2",
  "1-2": "@lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]",
  "2-1": "@lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]",
  "1-1-1": "@lg:grid-cols-3",
};
/** Around the columns: they stand under each other when it's narrow. */
export const columnsFrame = `@container ${SPACE}`;
export const columnsLook = ({ layout, align }: BlockAttrs<"columns">) =>
  `grid gap-x-8 gap-y-6 ${LAYOUT[layout]} ${align === "center" ? "items-center" : "items-start"}`;
export const columnLook = `@container min-w-0 space-y-5 ${EDGES}`;

const NOTICE: Record<
  BlockAttrs<"notice">["kind"],
  { title: string; box: string; head: string }
> = {
  tip: {
    title: "Tip",
    box: "border-emerald-600 bg-emerald-500/10",
    head: "text-emerald-800 dark:text-emerald-300",
  },
  note: {
    title: "Good to know",
    box: "border-foreground/50 bg-foreground/5",
    head: "text-foreground",
  },
  warning: {
    title: "Warning",
    box: "border-amber-500 bg-amber-500/15",
    head: "text-amber-900 dark:text-amber-300",
  },
};
/** The box, its heading, and the words of the heading. */
export const noticeLook = ({ kind, title }: BlockAttrs<"notice">) => ({
  box: `${SPACE} rounded-xl border-l-4 px-5 py-4 ${NOTICE[kind].box}`,
  head: `font-heading text-base font-semibold ${NOTICE[kind].head}`,
  text: "mt-1.5 space-y-2.5",
  title: title.trim() || NOTICE[kind].title,
});

export const faqLook = {
  list: `${SPACE} divide-y rounded-2xl border bg-card`,
  item: "px-5 py-4",
  question: "font-medium text-foreground",
  answer: "mt-3 space-y-3 text-muted-foreground",
};

export const tableLook = {
  /** Wide ones scroll by themselves on a phone. */
  frame: `${SPACE} overflow-x-auto rounded-xl border bg-card`,
  table: "w-full border-collapse text-[15px] leading-snug",
  row: "border-b last:border-b-0",
  cell: "min-w-24 space-y-1.5 border-r px-4 py-2.5 align-top last:border-r-0",
  head: "bg-muted/70 text-left font-semibold text-foreground",
};

/** The width of a photo in the text. */
export const PHOTO_WIDTH = {
  full: "",
  medium: "mx-auto max-w-md",
  small: "mx-auto max-w-60",
};
