// src/components/admin/website/visual/use-drag.ts
// Dragging a block to another place, with a mouse, pen or finger. Pressing without moving
// chooses the block.
"use client";

import {
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  AROUND,
  type Editor,
} from "@/components/admin/shared/forms/rich-text-tools";
import { follow, moveTo, selectBlock } from "../blocks/tree";
import { dropAt, type Place, type RectOf } from "./drop";

export type Held = { pos: number; type: string; place: Place | null };

/** Where each block is in the window. */
export const rectsOf =
  (editor: Editor): RectOf =>
  (pos) => {
    const dom = editor.view.nodeDOM(pos);
    return dom instanceof HTMLElement ? dom.getBoundingClientRect() : null;
  };

/** Farther than a hand moves by itself while pressing. */
const MOVED = 5;

export function useDrag(
  editor: Editor,
  /** The name that goes along with the pointer. */
  label: RefObject<HTMLElement | null>,
) {
  const [held, setHeld] = useState<Held | null>(null);
  const stop = useRef<() => void>(null);
  useEffect(() => () => stop.current?.(), []);

  const grab = (e: ReactPointerEvent, pos: number) => {
    if (e.button || stop.current) return;
    // The text keeps its cursor
    e.preventDefault();
    const start = { x: e.clientX, y: e.clientY };
    let at = start;
    let frame = 0;
    let place: Place | null = null;
    const block = follow(editor, pos);
    const type = editor.state.doc.nodeAt(pos)?.type.name ?? "";

    const look = () => {
      frame = requestAnimationFrame(look);
      const { pos } = block;
      if (pos === null) return end();
      // Near the top or bottom the page goes along
      const over = at.y - (window.innerHeight - AROUND.bottom);
      const under = at.y - AROUND.top;
      const by = over > 0 ? over : under < 0 ? under : 0;
      if (by) window.scrollBy({ top: by / 6, behavior: "instant" });

      place = dropAt(editor.state.doc, pos, at, rectsOf(editor));
      const text = editor.view.dom.getBoundingClientRect();
      const next: Held = {
        pos,
        type,
        place: place && {
          to: place.to,
          top: Math.round(place.top - text.top),
          left: Math.round(place.left - text.left),
          right: Math.round(place.right - text.left),
        },
      };
      setHeld((now) =>
        JSON.stringify(now) === JSON.stringify(next) ? now : next,
      );
      if (label.current)
        label.current.style.transform = `translate(${at.x + 14}px, ${at.y + 14}px)`;
    };
    const move = (e: PointerEvent) => {
      at = { x: e.clientX, y: e.clientY };
      if (!frame && Math.hypot(at.x - start.x, at.y - start.y) > MOVED) look();
    };
    const drop = () => {
      const { pos } = block;
      const moved = frame > 0;
      const to = place?.to;
      end();
      if (pos === null) return;
      if (!moved) selectBlock(editor, pos);
      else if (to !== undefined) moveTo(editor, pos, to, true);
    };
    const keys = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopPropagation();
      end();
    };
    function end() {
      cancelAnimationFrame(frame);
      stop.current = null;
      block.stop();
      setHeld(null);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", drop);
      window.removeEventListener("pointercancel", end);
      window.removeEventListener("keydown", keys, true);
    }
    stop.current = end;
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", drop);
    window.addEventListener("pointercancel", end);
    window.addEventListener("keydown", keys, true);
  };
  return { held, grab };
}
