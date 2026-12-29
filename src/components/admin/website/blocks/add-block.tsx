// src/components/admin/website/blocks/add-block.tsx
// Adding a block to an article: the menu with every kind, and the + beside the line the
// cursor is on.
"use client";

import {
  Columns2,
  FileText,
  Heading2,
  Heading3,
  Heading4,
  ImagePlus,
  Images,
  Lightbulb,
  List,
  ListChecks,
  ListOrdered,
  type LucideIcon,
  MessageCircleQuestion,
  Minus,
  Package,
  PaintBucket,
  Play,
  Plus,
  Quote,
  RectangleHorizontal,
  Table,
  Type,
  UnfoldVertical,
} from "lucide-react";
import { DropdownMenu as Menu } from "radix-ui";
import { type ReactNode, useRef, useState } from "react";
import type {
  Editor,
  TextPhoto,
} from "@/components/admin/shared/forms/rich-text-tools";
import type { RichNode } from "@/lib/content/rich-text";
import { boxOf, showLine, usePlace } from "./block-bar";
import { BLOCK_NAMES } from "./names";
import { lineAt, placeBlock, selectBlock } from "./tree";

type Screen = {
  editor: Editor;
  photo: TextPhoto;
  /** Opens the settings, for a block that needs filling in. */
  onSettings: () => void;
};
type Kind = {
  label: string;
  icon: LucideIcon;
  add: (screen: Screen) => void;
};

const line: RichNode = { type: "paragraph" };
const some = (n: number, node: RichNode) =>
  Array.from({ length: n }, () => node);
const list = (type: string, item = "listItem"): RichNode => ({
  type,
  content: [{ type: item, content: [line] }],
});
const row = (cell: string): RichNode => ({
  type: "tableRow",
  content: some(3, { type: cell, content: [line] }),
});

/** Puts this block in the text; `fill` when its settings have to be filled in first. */
const put =
  (node: RichNode, fill = false) =>
  ({ editor, onSettings }: Screen) => {
    placeBlock(editor, node);
    if (fill) onSettings();
  };

const named = (
  type: string,
  icon: LucideIcon,
  content?: RichNode[],
  fill?: boolean,
): Kind => ({
  label: BLOCK_NAMES[type],
  icon,
  add: put({ type, content }, fill),
});

const GROUPS: { title: string; kinds: Kind[] }[] = [
  {
    title: "Text",
    kinds: [
      { label: BLOCK_NAMES.paragraph, icon: Type, add: put(line) },
      {
        label: "Heading",
        icon: Heading2,
        add: put({ type: "heading", attrs: { level: 2 } }),
      },
      {
        label: "Sub-heading",
        icon: Heading3,
        add: put({ type: "heading", attrs: { level: 3 } }),
      },
      {
        label: "Small heading",
        icon: Heading4,
        add: put({ type: "heading", attrs: { level: 4 } }),
      },
      { label: "Bullet list", icon: List, add: put(list("bulletList")) },
      {
        label: "Numbered list",
        icon: ListOrdered,
        add: put(list("orderedList")),
      },
      {
        label: BLOCK_NAMES.taskList,
        icon: ListChecks,
        add: put(list("taskList", "taskItem")),
      },
      {
        label: "Quote",
        icon: Quote,
        add: put({ type: "blockquote", content: [line] }),
      },
      {
        label: "Line",
        icon: Minus,
        add: ({ editor }) => {
          placeBlock(editor, line);
          editor.commands.setHorizontalRule();
        },
      },
    ],
  },
  {
    title: "Photos and video",
    kinds: [
      {
        label: BLOCK_NAMES.image,
        icon: ImagePlus,
        add: ({ editor, photo }) => {
          placeBlock(editor, line);
          photo.choose();
        },
      },
      named("gallery", Images, undefined, true),
      named("video", Play, undefined, true),
    ],
  },
  {
    title: "Layout",
    kinds: [
      named("columns", Columns2, some(2, { type: "column", content: [line] })),
      named("section", PaintBucket, [line]),
      named("space", UnfoldVertical),
      named("table", Table, [row("tableHeader"), ...some(2, row("tableCell"))]),
    ],
  },
  {
    title: "For customers",
    kinds: [
      named("notice", Lightbulb, [line]),
      named("faq", MessageCircleQuestion, [
        {
          type: "faqItem",
          content: [
            { type: "faqQuestion" },
            { type: "faqAnswer", content: [line] },
          ],
        },
      ]),
      named("product", Package, undefined, true),
      named("quotation", FileText),
      named("button", RectangleHorizontal, undefined, true),
    ],
  },
];

export function AddBlock({
  label,
  className,
  children,
  below,
  onOpen,
  ...screen
}: Screen & {
  /** Adds it below this block; left out, where the cursor is. */
  below?: number;
  onOpen?: (open: boolean) => void;
  /** For screen readers, when the button shows no words. */
  label?: string;
  className: string;
  children: ReactNode;
}) {
  const chosen = useRef<Kind>(null);
  return (
    <Menu.Root onOpenChange={onOpen}>
      <Menu.Trigger aria-label={label} title={label} className={className}>
        {children}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content
          align="start"
          sideOffset={6}
          collisionPadding={12}
          // Only now the cursor can go to the new block, or to its settings
          onCloseAutoFocus={(e) => {
            const kind = chosen.current;
            if (!kind) return;
            e.preventDefault();
            chosen.current = null;
            if (below !== undefined) selectBlock(screen.editor, below);
            kind.add(screen);
            // What's in it needs a moment to be there
            requestAnimationFrame(() => showLine(screen.editor));
          }}
          className="z-50 max-h-(--radix-dropdown-menu-content-available-height) w-[27rem] max-w-[calc(100vw-1.5rem)] columns-2 gap-2 overflow-y-auto rounded-xl border bg-background p-2 text-sm shadow-xl outline-none data-open:animate-in data-open:fade-in-0"
        >
          {GROUPS.map(({ title, kinds }) => (
            <Menu.Group key={title} className="mb-1 break-inside-avoid">
              <Menu.Label className="px-2.5 pt-1.5 pb-1 text-xs font-medium text-muted-foreground">
                {title}
              </Menu.Label>
              {kinds.map((kind) => (
                <Menu.Item
                  key={kind.label}
                  onSelect={() => {
                    chosen.current = kind;
                  }}
                  className="flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 leading-tight outline-none select-none data-highlighted:bg-muted"
                >
                  <kind.icon
                    className="size-4 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                  {kind.label}
                </Menu.Item>
              ))}
            </Menu.Group>
          ))}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}

/** The + in the margin, beside the line with the cursor. Its parent starts where the text does. */
export function AddBeside(screen: Screen) {
  const { editor } = screen;
  const [top, setTop] = useState<number | null>(null);
  usePlace(editor, () => {
    const { pos } = lineAt(editor.state);
    const dom = editor.view.nodeDOM(pos);
    const box = boxOf(editor, pos);
    setTop(
      box && dom instanceof HTMLElement
        ? box.top + Number.parseFloat(getComputedStyle(dom).paddingTop)
        : null,
    );
  });
  if (top === null) return null;
  return (
    <div className="absolute -left-11 max-sm:hidden" style={{ top }}>
      <AddBlock
        {...screen}
        label="Add a block here"
        className="grid size-7 place-items-center rounded-full border bg-background text-muted-foreground shadow-xs outline-none transition-colors hover:border-primary/40 hover:text-primary focus-visible:ring-4 focus-visible:ring-primary/15 data-open:border-primary/40 data-open:text-primary"
      >
        <Plus className="size-4" aria-hidden="true" />
      </AddBlock>
    </div>
  );
}
