// src/components/admin/website/blocks/nodes.tsx
// The blocks of an article as the editor knows them. What they store and where they may stand
// comes from lib/content/blocks.ts, and how they look from components/content/blocks, so an
// article is the same here and on the website.
"use client";

import { TaskItem, TaskList } from "@tiptap/extension-list";
import {
  Table,
  TableCell,
  TableHeader,
  TableRow,
} from "@tiptap/extension-table";
import type { Node as DocNode } from "@tiptap/pm/model";
import { NodeSelection, Plugin, TextSelection } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import {
  type Editor,
  Extension,
  Node,
  type NodeConfig,
  NodeViewWrapper,
  type ReactNodeViewProps,
  ReactNodeViewRenderer,
} from "@tiptap/react";
import type { ComponentType, ReactNode } from "react";
import { ButtonBlock } from "@/components/content/blocks/button";
import { GalleryBlock } from "@/components/content/blocks/gallery";
import {
  checkLook,
  columnLook,
  columnsFrame,
  columnsLook,
  faqLook,
  noticeLook,
  SPACE,
  sectionLook,
  spaceLook,
  stepsLook,
  tableLook,
} from "@/components/content/blocks/look";
import { ProductBlock } from "@/components/content/blocks/product";
import { QuotationBlock } from "@/components/content/blocks/quotation";
import { VideoBlock } from "@/components/content/blocks/video";
import {
  ALIGNS,
  type BlockAttrs,
  type BlockType,
  blockAttrs,
  INSIDE,
  storedOf,
} from "@/lib/content/blocks";
import { isStepList } from "@/lib/content/rich-text";
import { cn } from "@/lib/utils";
import { articleMarks } from "./marks";
import { addQuestion } from "./tree";
import { useProducts } from "./use-products";

/** What may stand in a block, the way the editor wants to hear it. */
const holds = (type: string) => `(${INSIDE[type].join("|")})+`;

const readStored = (type: string, el: HTMLElement) => {
  try {
    return storedOf(type, JSON.parse(el.dataset.stored ?? "{}")) ?? {};
  } catch {
    return storedOf(type) ?? {};
  }
};

/** Written into the page's HTML, so a block survives being copied and pasted. */
const marks = (type: string, attrs?: Record<string, unknown>) => ({
  "data-block": type,
  ...(attrs ? { "data-stored": JSON.stringify(attrs) } : {}),
});

function block(type: string, spec: Partial<NodeConfig>) {
  return Node.create({
    name: type,
    addAttributes: () =>
      Object.fromEntries(
        Object.entries(storedOf(type) ?? {}).map(([key, start]) => [
          key,
          {
            default: start,
            rendered: false,
            parseHTML: (el: HTMLElement) =>
              (readStored(type, el) as Record<string, unknown>)[key],
          },
        ]),
      ),
    parseHTML: () => [{ tag: `[data-block="${type}"]` }],
    ...spec,
  });
}

/* ------------------------------------------------------ with text in them */

const Article = Node.create({
  name: "doc",
  topNode: true,
  content: holds("doc"),
});

const Section = block("section", {
  content: holds("section"),
  isolating: true,
  defining: true,
  renderHTML: ({ node }) => {
    const attrs = blockAttrs("section", node.attrs);
    return [
      "div",
      { ...marks("section", attrs), class: sectionLook(attrs) },
      0,
    ];
  },
});

const Columns = block("columns", {
  content: "column{2,3}",
  isolating: true,
  renderHTML: ({ node }) => {
    const attrs = blockAttrs("columns", node.attrs);
    return [
      "div",
      { ...marks("columns", attrs), class: columnsFrame },
      ["div", { class: columnsLook(attrs) }, 0],
    ];
  },
});

const Column = block("column", {
  content: holds("column"),
  isolating: true,
  renderHTML: () => [
    "div",
    {
      ...marks("column"),
      // An empty one has to show where to write
      class: cn(
        columnLook,
        "rounded-lg outline outline-offset-4 outline-foreground/20 outline-dashed",
      ),
    },
    0,
  ],
});

const Notice = block("notice", {
  content: holds("notice"),
  defining: true,
  parseHTML: () => [
    { tag: '[data-block="notice"]', contentElement: "[data-inside]" },
  ],
  renderHTML: ({ node }) => {
    const attrs = blockAttrs("notice", node.attrs);
    const look = noticeLook(attrs);
    return [
      "div",
      { ...marks("notice", attrs), class: look.box },
      ["p", { class: look.head, contenteditable: "false" }, look.title],
      ["div", { class: look.text, "data-inside": "" }, 0],
    ];
  },
});

/** Grey words in an empty line. */
const hint =
  "before:pointer-events-none before:float-left before:h-0 before:font-normal before:text-muted-foreground/60";

const Faq = block("faq", {
  content: "faqItem+",
  isolating: true,
  renderHTML: () => ["div", { ...marks("faq"), class: faqLook.list }, 0],
});
const FaqQuestion = block("faqQuestion", {
  content: "text*",
  isolating: true,
  defining: true,
  renderHTML: () => [
    "div",
    {
      ...marks("faqQuestion"),
      class: cn(
        faqLook.question,
        hint,
        "[&:has(>br:only-child)]:before:content-['Question']",
      ),
    },
    0,
  ],
});
const FaqAnswer = block("faqAnswer", {
  content: holds("faqAnswer"),
  isolating: true,
  renderHTML: () => [
    "div",
    {
      ...marks("faqAnswer"),
      class: cn(
        faqLook.answer,
        "[&>p:only-child:has(>br:only-child)]:before:pointer-events-none [&>p:only-child:has(>br:only-child)]:before:float-left [&>p:only-child:has(>br:only-child)]:before:h-0 [&>p:only-child:has(>br:only-child)]:before:text-muted-foreground/60 [&>p:only-child:has(>br:only-child)]:before:content-['Answer']",
      ),
    },
    0,
  ],
});

/** The question the cursor is in, and whether it's in the question or the answer. */
function questionAt(editor: Editor) {
  const { selection } = editor.state;
  const { $from } = selection;
  if (!selection.empty) return null;
  for (let depth = $from.depth; depth > 1; depth--)
    if ($from.node(depth).type.name === "faqItem")
      return {
        $from,
        depth,
        pos: $from.before(depth),
        item: $from.node(depth),
        asking: $from.parent.type.name === "faqQuestion",
      };
  return null;
}

const FaqItem = block("faqItem", {
  content: "faqQuestion faqAnswer",
  renderHTML: () => ["div", { ...marks("faqItem"), class: faqLook.item }, 0],
  addKeyboardShortcuts() {
    return {
      // From the question to its answer, and from an empty last line to the next question
      Enter: ({ editor }) => {
        const at = questionAt(editor);
        if (!at) return false;
        const { $from, depth, pos, item } = at;
        if (at.asking) {
          const answer = pos + 1 + (item.firstChild?.nodeSize ?? 0);
          return editor.commands.setTextSelection(answer + 2);
        }
        const answer = $from.node(depth + 1);
        const last =
          $from.depth === depth + 2 &&
          !$from.parent.content.size &&
          answer.childCount > 1 &&
          $from.index(depth + 1) === answer.childCount - 1;
        if (!last) return false;
        editor.view.dispatch(
          editor.state.tr.delete($from.before(), $from.after()),
        );
        addQuestion(editor, $from.before(depth - 1), pos);
        return true;
      },
      Backspace: ({ editor }) => {
        const at = questionAt(editor);
        if (!at || at.$from.parentOffset) return false;
        const { $from, depth, pos, item } = at;
        if (at.asking) {
          const empty =
            !item.textContent && $from.node(depth - 1).childCount > 1;
          if (empty) {
            const tr = editor.state.tr.delete(pos, pos + item.nodeSize);
            tr.setSelection(TextSelection.near(tr.doc.resolve(pos), -1));
            editor.view.dispatch(tr);
          }
          return true;
        }
        // At the start of the answer: back to the question
        if ($from.depth !== depth + 2 || $from.index(depth + 1)) return false;
        return editor.commands.setTextSelection(
          pos + 1 + (item.firstChild?.nodeSize ?? 0) - 1,
        );
      },
    };
  },
});

/* ------------------------------------------------------------------ table */

const cells = holds("tableCell");
const Tables = [
  Table.extend({
    // Not one of the blocks that lists and quotes can hold
    group: "tables",
    renderHTML: () => [
      "div",
      { class: tableLook.frame },
      ["table", { class: tableLook.table }, ["tbody", 0]],
    ],
    addNodeView: () => null,
  }),
  TableRow.configure({ HTMLAttributes: { class: tableLook.row } }),
  TableCell.extend({ content: cells }).configure({
    HTMLAttributes: {
      class: cn(tableLook.cell, "[&.selectedCell]:bg-primary/10"),
    },
  }),
  TableHeader.extend({ content: cells }).configure({
    HTMLAttributes: {
      class: cn(
        tableLook.cell,
        tableLook.head,
        "[&.selectedCell]:bg-primary/10",
      ),
    },
  }),
];

/* ---------------------------------------------------- filled in by settings */

/** In place of a block that isn't filled in yet. */
const Empty = ({ name, children }: { name: string; children: ReactNode }) => (
  <div className="rounded-xl border border-dashed border-foreground/25 bg-muted/40 px-5 py-6 text-center text-sm leading-relaxed text-muted-foreground">
    <span className="block font-medium text-foreground">{name}</span>
    {children}
  </div>
);

/** A block without text to type in: shown as on the website, pressing it selects it. */
function shown<T extends BlockType>(
  type: T,
  Show: ComponentType<BlockAttrs<T>>,
  className = SPACE,
) {
  const View = ({ node }: ReactNodeViewProps) => {
    const Block = Show as ComponentType<Record<string, unknown>>;
    return (
      <NodeViewWrapper data-drag-handle className="cursor-default select-none">
        <Block {...blockAttrs(type, node.attrs)} />
      </NodeViewWrapper>
    );
  };
  return block(type, {
    atom: true,
    draggable: true,
    renderHTML: ({ node }) => ["div", marks(type, node.attrs)],
    addNodeView: () => ReactNodeViewRenderer(View, { className }),
  });
}

const Gallery = shown("gallery", (g) =>
  g.photos.length ? (
    <GalleryBlock {...g} still />
  ) : (
    <Empty name="Gallery">Add its photos in the settings.</Empty>
  ),
);

const Video = shown("video", (v) =>
  v.id ? (
    <VideoBlock {...v} still />
  ) : (
    <Empty name="YouTube video">Paste its link in the settings.</Empty>
  ),
);

const Button = shown(
  "button",
  (b) => (
    <div className={cn(!(b.href && b.label) && "opacity-50")}>
      <ButtonBlock {...b} label={b.label || "Button"} still />
    </div>
  ),
  "",
);

const Space = shown(
  "space",
  ({ size }) => (
    <div
      className={cn(
        "rounded-lg outline outline-foreground/20 outline-dashed",
        spaceLook[size],
      )}
    />
  ),
  "",
);

const Quotation = shown("quotation", (q) => <QuotationBlock {...q} still />);

const Product = shown("product", ({ slug }) => {
  const product = useProducts(slug ? [slug] : []).get(slug);
  if (product) return <ProductBlock product={product} still />;
  return (
    <Empty name="Product">
      {!slug
        ? "Choose it in the settings."
        : product === undefined
          ? "Loading…"
          : "It isn’t on the website any more, so readers don’t see it. Choose another in the settings."}
    </Empty>
  );
});

/** Lines can stand in the middle or at the end. */
const Aligned = Extension.create({
  name: "aligned",
  addGlobalAttributes: () => [
    {
      types: ["paragraph", "heading"],
      attributes: {
        align: {
          default: null,
          parseHTML: (el) =>
            ALIGNS.find((align) => align === el.style.textAlign) ?? null,
          renderHTML: ({ align }) =>
            align ? { style: `text-align: ${align}` } : {},
        },
      },
    },
  ],
});

/** The list's own look goes before that of the other lists in the text. */
const Checklist = [
  TaskList.configure({
    HTMLAttributes: { class: `!list-none !pl-0 ${checkLook.list}` },
  }),
  TaskItem.configure({
    HTMLAttributes: {
      class: cn(
        checkLook.item,
        "relative !pl-0 [&>div]:min-w-0 [&>div]:flex-1 [&>label]:contents [&_input]:mt-[0.28em] [&_input]:size-[1.05em] [&_input]:shrink-0 [&_input]:cursor-pointer [&_input]:accent-primary",
      ),
    },
    a11y: {
      checkboxLabel: (node) => `Ticked: ${node.textContent || "empty line"}`,
    },
  }),
];

/** Numbered lists that the website shows as steps look like it here too. */
const Steps = Extension.create({
  name: "steps",
  addProseMirrorPlugins: () => [
    new Plugin<DecorationSet>({
      state: {
        init: (_, { doc }) => stepsIn(doc),
        apply: (tr, before) => (tr.docChanged ? stepsIn(tr.doc) : before),
      },
      props: {
        decorations(state) {
          return this.getState(state);
        },
      },
    }),
  ],
});
function stepsIn(doc: DocNode) {
  const found: Decoration[] = [];
  doc.descendants((node, pos) => {
    if (node.type.name === "orderedList" && isStepList(node.toJSON()))
      found.push(
        Decoration.node(pos, pos + node.nodeSize, {
          class: stepsLook,
          style: `counter-reset: step ${Number(node.attrs.start ?? 1) - 1}`,
        }),
      );
    return !node.isTextblock;
  });
  return DecorationSet.create(doc, found);
}

/* ------------------------------------------------------------------- keys */

/** Whether the cursor is at the very start or end of a section or column. */
function atEdge(editor: Editor, end: boolean) {
  const { selection } = editor.state;
  if (!selection.empty || !(selection instanceof TextSelection)) return false;
  const { $from } = selection;
  if ($from.parentOffset !== (end ? $from.parent.content.size : 0))
    return false;
  for (let depth = $from.depth - 1; depth > 0; depth--) {
    const node = $from.node(depth);
    if (node.type.spec.isolating) return true;
    if ($from.index(depth) !== (end ? node.childCount - 1 : 0)) return false;
  }
  return false;
}

const Keys = Extension.create({
  name: "blockKeys",
  // After every other rule for the same keys
  priority: 1,
  addKeyboardShortcuts: () => ({
    // A section or column doesn't run into what's before or after it
    Backspace: ({ editor }) => atEdge(editor, false),
    Delete: ({ editor }) => atEdge(editor, true),
  }),
  addProseMirrorPlugins: () => [
    new Plugin({
      props: {
        // Typing with a whole block selected would replace it
        handleTextInput: ({ state }) =>
          state.selection instanceof NodeSelection &&
          state.selection.node.isBlock,
        // What's pasted then goes below it
        handlePaste: (view) => {
          const { selection, schema, tr } = view.state;
          if (
            selection instanceof NodeSelection &&
            selection.node.isBlock &&
            selection.$to.parent.canReplaceWith(
              selection.$to.index(),
              selection.$to.index(),
              schema.nodes.paragraph,
            )
          ) {
            tr.insert(selection.to, schema.nodes.paragraph.create());
            tr.setSelection(TextSelection.create(tr.doc, selection.to + 1));
            view.dispatch(tr);
          }
          return false;
        },
      },
    }),
  ],
});

/** For useRichText: turns the editor into the one for articles. */
export const articleBlocks = [
  Article,
  Section,
  Columns,
  Column,
  Notice,
  Faq,
  FaqItem,
  FaqQuestion,
  FaqAnswer,
  ...Tables,
  Gallery,
  Video,
  Button,
  Quotation,
  Product,
  Space,
  Aligned,
  ...Checklist,
  ...articleMarks,
  Steps,
  Keys,
];
