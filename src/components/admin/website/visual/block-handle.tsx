// src/components/admin/website/visual/block-handle.tsx
// What lies over the article while it's changed visually: the outline of the block the mouse is
// on with a handle to drag it and a + to add one below it, and the line that shows where a
// block goes. On a touch screen the handle is on the line that was tapped.
"use client";

import { useEditorState } from "@tiptap/react";
import { Plus } from "lucide-react";
import {
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import type {
  Editor,
  TextPhoto,
} from "@/components/admin/shared/forms/rich-text-tools";
import { AddBlock } from "../blocks/add-block";
import { boxOf, Grip, usePlace } from "../blocks/block-bar";
import { BLOCK_NAMES } from "../blocks/names";
import { lineAt } from "../blocks/tree";
import { blockAt } from "./drop";
import { type Held, rectsOf } from "./use-drag";

type Box = NonNullable<ReturnType<typeof boxOf>>;

/** Where this block is, kept up to date. */
function useBox(editor: Editor, pos: number | null) {
  const [box, setBox] = useState<Box | null>(null);
  usePlace(editor, () => {
    const next = pos === null ? null : boxOf(editor, pos);
    setBox((now) =>
      JSON.stringify(now) === JSON.stringify(next) ? now : next,
    );
  });
  return box;
}

export function BlockHandle({
  editor,
  photo,
  chosen,
  held,
  onGrab,
  onSettings,
}: {
  editor: Editor;
  photo: TextPhoto;
  /** The one with the bar, which has its own handle. */
  chosen?: number;
  held: Held | null;
  onGrab: (e: ReactPointerEvent, pos: number) => void;
  onSettings: () => void;
}) {
  const [over, setOver] = useState<number | null>(null);
  /** Its menu is open. */
  const [adding, setAdding] = useState(false);
  const own = useRef<HTMLDivElement>(null);
  const line = useEditorState({
    editor,
    selector: ({ editor: { state } }) => lineAt(state).pos,
  });

  const look = useEffectEvent((e: PointerEvent) => {
    if (adding || held || e.pointerType === "touch") return;
    if (own.current?.contains(e.target as Node)) return;
    // Beside the text the last one stays, on the way to its handle
    const at = editor.view.dom.contains(e.target as Node)
      ? blockAt(
          editor.state.doc,
          { x: e.clientX, y: e.clientY },
          rectsOf(editor),
        )
      : over;
    if (at !== null) setOver(at);
  });
  // What's typed moves the blocks, and the handle would only be in the way
  const typed = useEffectEvent(() => {
    if (!adding) setOver(null);
  });
  useEffect(() => {
    const move = (e: PointerEvent) => look(e);
    const change = ({
      transaction,
    }: {
      transaction: { docChanged: boolean };
    }) => transaction.docChanged && typed();
    window.addEventListener("pointermove", move);
    editor.on("transaction", change);
    return () => {
      window.removeEventListener("pointermove", move);
      editor.off("transaction", change);
    };
  }, [editor]);

  const touch =
    typeof matchMedia === "function" && matchMedia("(hover: none)").matches;
  const pos = over ?? (touch ? line : null);
  const box = useBox(editor, pos);
  if (pos === null || !box || pos === chosen || held) return null;
  const type = editor.state.doc.nodeAt(pos)?.type.name ?? "";
  const name = BLOCK_NAMES[type];
  return (
    <div
      className="pointer-events-none absolute z-10 rounded-lg outline-1 outline-offset-4 outline-primary/40 outline-dashed"
      style={box}
    >
      <div
        ref={own}
        className="pointer-events-auto absolute bottom-full left-0 flex h-6 items-center rounded-md border bg-background text-xs font-medium whitespace-nowrap text-muted-foreground shadow-sm"
      >
        <Grip
          label={`${name}: drag to move it, click to choose it`}
          onGrab={(e) => onGrab(e, pos)}
          className="h-full gap-0.5 rounded-l-md pr-2 pl-0.5 [&_svg]:size-3.5"
        >
          {name}
        </Grip>
        <AddBlock
          editor={editor}
          photo={photo}
          onSettings={onSettings}
          below={pos}
          onOpen={setAdding}
          label="Add a block below it"
          className="grid h-full w-6 place-items-center rounded-r-md border-l outline-none hover:bg-muted hover:text-primary focus-visible:ring-2 focus-visible:ring-ring/60 data-open:text-primary"
        >
          <Plus className="size-3.5" aria-hidden="true" />
        </AddBlock>
      </div>
    </div>
  );
}

/** While a block is dragged: the block itself pale, where it goes, and its name at the mouse. */
export function DragMarks({
  editor,
  held,
  label,
}: {
  editor: Editor;
  held: Held;
  label: RefObject<HTMLElement | null>;
}) {
  const box = useBox(editor, held.pos);
  const { place } = held;
  return (
    <>
      {box ? (
        <div
          className="pointer-events-none absolute z-10 rounded-lg bg-background/70"
          style={box}
        />
      ) : null}
      {place ? (
        <div
          className="pointer-events-none absolute z-20 h-1 -translate-y-1/2 rounded-full bg-primary"
          style={{
            top: place.top,
            left: place.left,
            width: place.right - place.left,
          }}
        />
      ) : null}
      <span
        ref={label}
        className="pointer-events-none fixed top-0 left-0 z-50 rounded-lg bg-foreground px-3 py-1.5 text-[13px] font-medium text-background shadow-lg"
      >
        {BLOCK_NAMES[held.type]}
      </span>
    </>
  );
}
