// src/components/admin/shared/forms/text-toolbar.tsx
// The buttons above a text. Articles have more of them than the other texts: which ones there
// are goes by what the text can hold.
"use client";

import { useEditorState } from "@tiptap/react";
import {
  Baseline,
  Bold,
  Heading2,
  Heading3,
  Heading4,
  Highlighter,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListChecks,
  ListOrdered,
  Loader2,
  Minus,
  Quote,
  Redo2,
  RemoveFormatting,
  Smile,
  Strikethrough,
  Superscript,
  TextAlignCenter,
  TextAlignEnd,
  TextAlignStart,
  Underline,
  Undo2,
  Unlink,
} from "lucide-react";
import { type ReactNode, useState } from "react";
import { colourLook, highlightLook } from "@/components/content/blocks/look";
import { ALIGNS, COLOURS, HIGHLIGHTS } from "@/lib/content/blocks";
import { isSafeHref } from "@/lib/content/safe-urls";
import { cn } from "@/lib/utils";
import { clearLook } from "./clear-look";
import { EMOJI } from "./emoji";
import type { Editor, TextPhoto } from "./rich-text-tools";
import { type Choice, Tool, ToolMenu } from "./tool-menu";

const SCRIPTS = [
  {
    name: "subscript",
    label: "Low, as in H2O",
    face: (
      <>
        Low, as in H<sub>2</sub>O
      </>
    ),
  },
  {
    name: "superscript",
    label: "High, as in m2",
    face: (
      <>
        High, as in m<sup>2</sup>
      </>
    ),
  },
];

const TONES: Record<string, string> = {
  red: "Red",
  grey: "Grey",
  black: "Black",
  yellow: "Yellow",
};

const SIDES = {
  center: { label: "Middle", Icon: TextAlignCenter },
  right: { label: "Right", Icon: TextAlignEnd },
};

const Divider = () => (
  <span className="mx-0.5 h-5 w-px shrink-0 bg-border" aria-hidden="true" />
);

/** The buttons above the text. */
export function TextToolbar({
  editor,
  photo,
  start,
  end,
  className,
}: {
  editor: Editor;
  /** Leave out for text without photos (the photo button is hidden). */
  photo?: TextPhoto;
  /** Before the other buttons. */
  start?: ReactNode;
  /** After them. */
  end?: ReactNode;
  className?: string;
}) {
  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      underline: e.isActive("underline"),
      strike: e.isActive("strike"),
      h2: e.isActive("heading", { level: 2 }),
      h3: e.isActive("heading", { level: 3 }),
      h4: e.isActive("heading", { level: 4 }),
      bullet: e.isActive("bulletList"),
      ordered: e.isActive("orderedList"),
      quote: e.isActive("blockquote"),
      check: e.isActive("taskList"),
      // Only articles have these
      more: "colour" in e.schema.marks,
      align: ALIGNS.find((align) => e.isActive({ align })),
      script: SCRIPTS.find(({ name }) => e.isActive(name))?.name,
      colour: e.getAttributes("colour").tone as string | undefined,
      highlight: e.getAttributes("highlight").tone as string | undefined,
      link: e.isActive("link"),
      href: (e.getAttributes("link").href as string | undefined) ?? "",
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });
  const [linkOpen, setLinkOpen] = useState(false);
  const [href, setHref] = useState("");
  const [linkError, setLinkError] = useState<string | null>(null);
  const chain = () => editor.chain().focus();
  const Side = s.align ? SIDES[s.align].Icon : TextAlignStart;
  const setAlign = (align: (typeof ALIGNS)[number] | null = null) =>
    chain()
      .updateAttributes("paragraph", { align })
      .updateAttributes("heading", { align })
      .run();
  /** Every colour there is, and one to take it away again. */
  const tones = <T extends string>(
    mark: "colour" | "highlight",
    all: readonly T[],
    look: Record<T, string>,
    none: string,
  ): Choice[] => [
    {
      label: none,
      active: !s[mark],
      onChoose: () =>
        chain().unsetMark(mark, { extendEmptyMarkRange: true }).run(),
    },
    ...all.map((tone) => ({
      label: TONES[tone],
      face: (
        <span className={cn("font-medium", look[tone])}>{TONES[tone]}</span>
      ),
      active: s[mark] === tone,
      onChoose: () => chain().setMark(mark, { tone }).run(),
    })),
  ];

  const openLink = () => {
    setHref(s.href);
    setLinkError(null);
    setLinkOpen(true);
  };
  const applyLink = () => {
    let url = href.trim();
    if (!url) {
      chain().extendMarkRange("link").unsetLink().run();
      setLinkOpen(false);
      return;
    }
    if (/^www\./i.test(url)) url = `https://${url}`;
    if (!isSafeHref(url)) {
      setLinkError(
        "Use a full link (https://…), an email (mailto:…) or a page on this site (/…).",
      );
      return;
    }
    chain().extendMarkRange("link").setLink({ href: url }).run();
    setLinkOpen(false);
  };

  return (
    <div className="border-b bg-muted/40">
      <div
        role="toolbar"
        aria-label="Formatting"
        className={cn("flex items-start gap-0.5 px-2 py-1.5", className)}
      >
        {/* On a phone they're in one row that moves sideways, to leave room for the text */}
        <div className="flex min-w-0 flex-1 items-center gap-0.5 max-sm:overflow-x-auto max-sm:[scrollbar-width:none] sm:flex-wrap">
          {start}
          <Tool
            label="Heading"
            active={s.h2}
            onClick={() => chain().toggleHeading({ level: 2 }).run()}
          >
            <Heading2 />
          </Tool>
          <Tool
            label="Sub-heading"
            active={s.h3}
            onClick={() => chain().toggleHeading({ level: 3 }).run()}
          >
            <Heading3 />
          </Tool>
          <Tool
            label="Small heading"
            active={s.h4}
            onClick={() => chain().toggleHeading({ level: 4 }).run()}
          >
            <Heading4 />
          </Tool>
          <Divider />
          <Tool
            label="Bold"
            active={s.bold}
            onClick={() => chain().toggleBold().run()}
          >
            <Bold />
          </Tool>
          <Tool
            label="Italic"
            active={s.italic}
            onClick={() => chain().toggleItalic().run()}
          >
            <Italic />
          </Tool>
          <Tool
            label="Underline"
            active={s.underline}
            onClick={() => chain().toggleUnderline().run()}
          >
            <Underline />
          </Tool>
          <Tool
            label="Strikethrough"
            active={s.strike}
            onClick={() => chain().toggleStrike().run()}
          >
            <Strikethrough />
          </Tool>
          {s.more ? (
            <>
              <ToolMenu
                label="Small, low or high"
                active={!!s.script}
                choices={SCRIPTS.map(({ name, label, face }) => ({
                  label,
                  face,
                  active: s.script === name,
                  onChoose: () => chain().toggleMark(name).run(),
                }))}
              >
                <Superscript />
              </ToolMenu>
              <ToolMenu
                label="Text colour"
                active={!!s.colour}
                choices={tones("colour", COLOURS, colourLook, "No colour")}
              >
                <Baseline />
              </ToolMenu>
              <ToolMenu
                label="Highlight"
                active={!!s.highlight}
                choices={tones(
                  "highlight",
                  HIGHLIGHTS,
                  highlightLook,
                  "No highlight",
                )}
              >
                <Highlighter />
              </ToolMenu>
            </>
          ) : null}
          <Tool
            label="Clear formatting"
            onClick={() =>
              chain()
                .command(({ state, dispatch }) => {
                  // The state's own change, so it's one step to undo
                  if (dispatch) clearLook(state);
                  return true;
                })
                .run()
            }
          >
            <RemoveFormatting />
          </Tool>
          <Divider />
          <Tool
            label="Bullet list"
            active={s.bullet}
            onClick={() => chain().toggleBulletList().run()}
          >
            <List />
          </Tool>
          <Tool
            label="Numbered list"
            active={s.ordered}
            onClick={() => chain().toggleOrderedList().run()}
          >
            <ListOrdered />
          </Tool>
          {s.more ? (
            <Tool
              label="Checklist"
              active={s.check}
              onClick={() => chain().toggleList("taskList", "taskItem").run()}
            >
              <ListChecks />
            </Tool>
          ) : null}
          <Tool
            label="Quote"
            active={s.quote}
            onClick={() => chain().toggleBlockquote().run()}
          >
            <Quote />
          </Tool>
          <Tool
            label="Divider line"
            onClick={() => chain().setHorizontalRule().run()}
          >
            <Minus />
          </Tool>
          {s.more ? (
            <ToolMenu
              label="Left, middle or right"
              active={!!s.align}
              choices={[
                { label: "Left", active: !s.align, onChoose: setAlign },
                ...ALIGNS.map((align) => ({
                  label: SIDES[align].label,
                  active: s.align === align,
                  onChoose: () => setAlign(align),
                })),
              ]}
            >
              <Side />
            </ToolMenu>
          ) : null}
          <Divider />
          <Tool
            label={s.link ? "Edit link" : "Add link"}
            active={s.link || linkOpen}
            onClick={openLink}
          >
            <Link2 />
          </Tool>
          {s.link ? (
            <Tool
              label="Remove link"
              onClick={() => chain().extendMarkRange("link").unsetLink().run()}
            >
              <Unlink />
            </Tool>
          ) : null}
          {photo ? (
            <Tool
              label="Add photo"
              disabled={photo.busy}
              onClick={photo.choose}
            >
              {photo.busy ? (
                <Loader2 className="animate-spin" />
              ) : (
                <ImagePlus />
              )}
            </Tool>
          ) : null}
          {s.more ? (
            <ToolMenu
              label="Emoji"
              grid
              note="They look a little different on every phone."
              choices={EMOJI.map(([face, label]) => ({
                label,
                face,
                onChoose: () =>
                  chain().insertContent({ type: "text", text: face }).run(),
              }))}
            >
              <Smile />
            </ToolMenu>
          ) : null}
        </div>
        <span className="flex shrink-0">
          <Tool
            label="Undo"
            disabled={!s.canUndo}
            onClick={() => chain().undo().run()}
          >
            <Undo2 />
          </Tool>
          <Tool
            label="Redo"
            disabled={!s.canRedo}
            onClick={() => chain().redo().run()}
          >
            <Redo2 />
          </Tool>
        </span>
        {end}
      </div>
      {linkOpen ? (
        <div className="flex flex-wrap items-center gap-2 border-t bg-background px-3 py-2">
          <input
            // biome-ignore lint/a11y/noAutofocus: opened on purpose from the Link button
            autoFocus
            type="text"
            aria-label="Link address"
            placeholder="https://… or /product/…"
            value={href}
            onChange={(e) => setHref(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                applyLink();
              }
              if (e.key === "Escape") setLinkOpen(false);
            }}
            className="h-8 min-w-0 flex-1 rounded-md border bg-background px-2.5 text-sm outline-none focus-visible:border-ring"
          />
          <button
            type="button"
            onClick={applyLink}
            className="h-8 rounded-md bg-primary px-3 text-sm font-medium text-primary-foreground"
          >
            Apply
          </button>
          <button
            type="button"
            onClick={() => setLinkOpen(false)}
            className="h-8 rounded-md border px-3 text-sm"
          >
            Cancel
          </button>
          {linkError ? (
            <p className="w-full text-xs text-destructive">{linkError}</p>
          ) : (
            <p className="w-full text-xs text-muted-foreground">
              Select the words first. Leave empty and Apply to remove the link.
            </p>
          )}
        </div>
      ) : null}
      {photo?.status || photo?.error ? (
        <output className="block border-t bg-background px-3 py-1.5 text-xs text-muted-foreground">
          {photo.error ?? photo.status}
        </output>
      ) : null}
    </div>
  );
}
