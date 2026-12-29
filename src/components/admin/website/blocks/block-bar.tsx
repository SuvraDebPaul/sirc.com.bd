// src/components/admin/website/blocks/block-bar.tsx
// The line around the block that's being worked on, with a small bar on it: move it, open its
// settings or remove it. Its parent starts where the text does.
"use client";

import { useEditorState } from "@tiptap/react";
import {
  ArrowDown,
  ArrowUp,
  Copy,
  CornerLeftUp,
  GripVertical,
  Settings2,
  Trash2,
} from "lucide-react";
import {
  type PointerEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  AROUND,
  type Editor,
} from "@/components/admin/shared/forms/rich-text-tools";
import { cn } from "@/lib/utils";
import { BLOCK_NAMES } from "./names";
import {
  canMove,
  copyBlock,
  type Found,
  lineAt,
  moveBlock,
  removeBlock,
  selectBlock,
} from "./tree";

type Box = { top: number; left: number; width: number; height: number };

/** Runs `place` now and each time the lines of the text may have moved. */
export function usePlace(editor: Editor, place: () => void) {
  const latest = useRef(place);
  useEffect(() => {
    latest.current = place;
    place();
  }, [place]);
  useEffect(() => {
    const again = () => latest.current();
    editor.on("transaction", again);
    // Photos that load and windows that change width move them too
    const watch = new ResizeObserver(again);
    watch.observe(editor.view.dom);
    return () => {
      editor.off("transaction", again);
      watch.disconnect();
    };
  }, [editor]);
}

/** Where a block is, measured from the start of the text. */
export function boxOf(editor: Editor, pos: number): Box | null {
  const dom = editor.view.nodeDOM(pos);
  if (!(dom instanceof HTMLElement)) return null;
  const text = editor.view.dom.getBoundingClientRect();
  const { top, left, width, height } = dom.getBoundingClientRect();
  return { top: top - text.top, left: left - text.left, width, height };
}

/** Scrolls to the block or line with the cursor, also while the cursor is in the settings. */
export function showLine(editor: Editor) {
  if (editor.isDestroyed) return;
  const dom = editor.view.nodeDOM(lineAt(editor.state).pos);
  if (!(dom instanceof HTMLElement)) return;
  const { top, bottom } = dom.getBoundingClientRect();
  const above = top - AROUND.top;
  const below = bottom + AROUND.bottom - window.innerHeight;
  if (above < 0 || below > 0)
    window.scrollBy({
      top: above < 0 ? above : Math.min(above, below),
      behavior: "smooth",
    });
}

export function BlockBar({
  editor,
  blocks,
  found = blocks.at(-1),
  onSettings,
  onGrab,
  hidden,
}: {
  editor: Editor;
  /** The ones around the cursor (blocksAt), from the outside in. */
  blocks: Found[];
  /** The one it's for: the last of them, or a line of text that's chosen as a whole. */
  found?: Found;
  onSettings: () => void;
  /** Starts dragging it. */
  onGrab?: (e: PointerEvent, pos: number) => void;
  /** While something is dragged. */
  hidden?: boolean;
}) {
  const [box, setBox] = useState<Box | null>(null);
  const pos = found?.pos;
  usePlace(editor, () => {
    const next = pos === undefined ? null : boxOf(editor, pos);
    setBox((now) =>
      JSON.stringify(now) === JSON.stringify(next) ? now : next,
    );
  });
  const moves = useEditorState({
    editor,
    selector: ({ editor: { state } }) => ({
      up: pos !== undefined && canMove(state, pos, -1),
      down: pos !== undefined && canMove(state, pos, 1),
    }),
  });
  if (!found || !box || hidden) return null;
  const parent = blocks.findLast((b) => b.pos < found.pos);
  const hasSettings = blocks.some((b) => b.pos === found.pos);
  const name = BLOCK_NAMES[found.type];
  return (
    <div
      className="pointer-events-none absolute z-10 rounded-xl ring-2 ring-primary/45 ring-offset-2"
      style={box}
    >
      {/* Stays in sight while a long block scrolls by */}
      <div className="sticky top-40 w-max max-sm:top-52">
        <div
          role="toolbar"
          aria-label={name}
          className={cn(
            "pointer-events-auto absolute bottom-2 left-0 flex h-9 items-center rounded-lg border bg-background pr-1 text-[13px] font-medium whitespace-nowrap shadow-md",
            !onGrab && "pl-3",
          )}
        >
          {onGrab ? (
            <Grip
              label={`${name}: drag to move it`}
              onGrab={(e) => onGrab(e, found.pos)}
              className="mr-1 h-full gap-1 rounded-l-lg pr-2 pl-1.5 [&_svg]:size-4"
            >
              {name}
            </Grip>
          ) : (
            <span className="mr-2">{name}</span>
          )}
          {parent ? (
            <Tool
              label={`Go to ${BLOCK_NAMES[parent.type]}`}
              onClick={() => selectBlock(editor, parent.pos)}
            >
              <CornerLeftUp />
            </Tool>
          ) : null}
          <Tool
            label="Move up"
            disabled={!moves.up}
            onClick={() => moveBlock(editor, found.pos, -1)}
          >
            <ArrowUp />
          </Tool>
          <Tool
            label="Move down"
            disabled={!moves.down}
            onClick={() => moveBlock(editor, found.pos, 1)}
          >
            <ArrowDown />
          </Tool>
          <Tool
            label="Copy it below"
            onClick={() => copyBlock(editor, found.pos)}
          >
            <Copy />
          </Tool>
          {hasSettings ? (
            <Tool label="Settings" onClick={onSettings}>
              <Settings2 />
            </Tool>
          ) : null}
          <Tool
            label="Remove"
            onClick={() => removeBlock(editor, found.pos)}
            className="hover:text-destructive"
          >
            <Trash2 />
          </Tool>
        </div>
      </div>
    </div>
  );
}

/** To hold a block by. */
export const Grip = ({
  label,
  onGrab,
  className,
  children,
}: {
  label: string;
  onGrab: (e: PointerEvent) => void;
  className?: string;
  children?: ReactNode;
}) => (
  <button
    type="button"
    title={label}
    aria-label={label}
    onPointerDown={onGrab}
    // The cursor stays where it is in the text
    onMouseDown={(e) => e.preventDefault()}
    className={cn(
      "flex cursor-grab touch-none items-center outline-none select-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60",
      className,
    )}
  >
    <GripVertical aria-hidden="true" />
    {children}
  </button>
);

const Tool = ({
  label,
  disabled,
  onClick,
  className,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  className?: string;
  children: ReactNode;
}) => (
  <button
    type="button"
    title={label}
    aria-label={label}
    disabled={disabled}
    // The cursor stays where it is in the text
    onMouseDown={(e) => e.preventDefault()}
    onClick={onClick}
    className={cn(
      "grid size-7 place-items-center rounded-md text-foreground/70 outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 disabled:pointer-events-none disabled:opacity-30 [&_svg]:size-4",
      className,
    )}
  >
    {children}
  </button>
);
