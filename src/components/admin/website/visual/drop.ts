// src/components/admin/website/visual/drop.ts
// Which block is at a point of the screen, and where one that's being dragged would go. It only
// needs to know where each block is, so it can be tested without a screen.
import type { Node } from "@tiptap/pm/model";
import { INSIDE } from "@/lib/content/blocks";

export type Rect = Pick<DOMRect, "top" | "bottom" | "left" | "right">;
export type Point = { x: number; y: number };
/** Where a block is on the screen; null when it isn't there. */
export type RectOf = (pos: number) => Rect | null;
export type Place = {
  /** Between which blocks, as a position in the text. */
  to: number;
  /** The line that shows it. */
  top: number;
  left: number;
  right: number;
};

type Host = { node: Node /** Where what's in it starts. */; start: number };

/** This close to its edge, a block goes before or after a section, not in it. */
const EDGE = 10;
/** Less for a low one, like an empty column. */
const edgeOf = ({ top, bottom }: Rect) => Math.min(EDGE, (bottom - top) / 4);

/** The blocks in it, with where they are. */
function blocksIn({ node, start }: Host, rectOf: RectOf) {
  const blocks: { node: Node; pos: number; rect: Rect }[] = [];
  node.forEach((child, offset) => {
    const rect = rectOf(start + offset);
    if (rect) blocks.push({ node: child, pos: start + offset, rect });
  });
  return blocks;
}

const away = (r: Rect, { x, y }: Point) =>
  Math.hypot(
    Math.max(r.left - x, 0, x - r.right),
    Math.max(r.top - y, 0, y - r.bottom),
  );

/** The block at this point: the innermost one that can be moved by itself. */
export function blockAt(doc: Node, at: Point, rectOf: RectOf): number | null {
  let host: Host = { node: doc, start: 0 };
  let found: number | null = null;
  for (;;) {
    const under = blocksIn(host, rectOf).find(({ rect }) => !away(rect, at));
    if (!under) return found;
    const { node, pos } = under;
    // A column by itself stays where it is
    if (node.type.name !== "column") found = pos;
    if (!["section", "columns", "column"].includes(node.type.name))
      return found;
    host = { node, start: pos + 1 };
  }
}

/** Where the block at `from` goes when it's let go at this point. */
export function dropAt(
  doc: Node,
  from: number,
  at: Point,
  rectOf: RectOf,
): Place | null {
  const held = doc.nodeAt(from);
  if (!held) return null;
  const fits = (host: string) => INSIDE[host].includes(held.type.name);

  /** The section or column at this point, if it can go in there. */
  const within = (host: Host): Host | null => {
    const under = blocksIn(host, rectOf).find(
      ({ pos, rect }) =>
        pos !== from &&
        at.y > rect.top + edgeOf(rect) &&
        at.y < rect.bottom - edgeOf(rect),
    );
    if (!under) return null;
    const inside = { node: under.node, start: under.pos + 1 };
    if (under.node.type.name === "section" && fits("section")) return inside;
    if (under.node.type.name !== "columns" || !fits("column")) return null;
    const [column] = blocksIn(inside, rectOf).sort(
      (a, b) => away(a.rect, at) - away(b.rect, at),
    );
    return column ? { node: column.node, start: column.pos + 1 } : null;
  };

  let host: Host = { node: doc, start: 0 };
  for (let next = within(host); next; next = within(host)) host = next;

  const blocks = blocksIn(host, rectOf);
  if (!blocks.length) return null;
  const below = blocks.findIndex(
    ({ rect }) => at.y < (rect.top + rect.bottom) / 2,
  );
  const next = below < 0 ? undefined : blocks[below];
  const last = below < 0 ? blocks.at(-1) : blocks[below - 1];
  const to = next ? next.pos : host.start + host.node.content.size;
  // Where it is already
  if (to === from || to === from + held.nodeSize) return null;
  const { left, right } = (next ?? last ?? blocks[0]).rect;
  const top =
    last && next
      ? (last.rect.bottom + next.rect.top) / 2
      : next
        ? next.rect.top - EDGE
        : (last?.rect.bottom ?? 0) + EDGE;
  return { to, top, left, right };
}
