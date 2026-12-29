// src/components/admin/website/blocks/tree.ts
// Finding, adding, moving and removing the blocks of an article. Blocks can stand in a section
// or column, so each is known by its position in the text.
import type { Node } from "@tiptap/pm/model";
import {
  type EditorState,
  NodeSelection,
  TextSelection,
  type Transaction,
} from "@tiptap/pm/state";
import type { Editor } from "@/components/admin/shared/forms/rich-text-tools";
import {
  type BlockAttrs,
  columnsIn,
  HOSTS,
  INSIDE,
  storedOf,
} from "@/lib/content/blocks";

/** A block with settings of its own, and its place in the text. */
export type Found = {
  type: string;
  pos: number;
  attrs: Record<string, unknown>;
};

const hasSettings = (type: string) =>
  storedOf(type) !== undefined || ["image", "faq", "table"].includes(type);

/** The blocks around the cursor, from the outside in; the last is the one being worked on. */
export function blocksAt({ selection }: EditorState): Found[] {
  const { $from } = selection;
  const found: Found[] = [];
  for (let depth = 1; depth <= $from.depth; depth++) {
    const { type, attrs } = $from.node(depth);
    if (hasSettings(type.name))
      found.push({ type: type.name, pos: $from.before(depth), attrs });
  }
  if (selection instanceof NodeSelection) {
    const { type, attrs } = selection.node;
    if (hasSettings(type.name))
      found.push({ type: type.name, pos: selection.from, attrs });
  }
  return found;
}

/** What the bar is about: that block, or a line of text that's chosen as a whole. */
export function chosenAt(state: EditorState): Found | undefined {
  const { selection } = state;
  if (
    selection instanceof NodeSelection &&
    HOSTS.includes(selection.$from.parent.type.name)
  ) {
    const { type, attrs } = selection.node;
    return { type: type.name, pos: selection.from, attrs };
  }
  return blocksAt(state).at(-1);
}

/** The line or block the cursor is in, in the section or column it stands in. */
export function lineAt(
  { selection, doc }: Pick<EditorState, "selection" | "doc">,
  /** The nearest one that something of this kind can stand beside. */
  type?: string,
) {
  const { $from } = selection;
  let depth = $from.depth;
  while (
    depth > 0 &&
    !(
      HOSTS.includes($from.node(depth).type.name) &&
      (!type || INSIDE[$from.node(depth).type.name].includes(type))
    )
  )
    depth--;
  const pos = $from.depth > depth ? $from.before(depth + 1) : $from.pos;
  return { pos, node: doc.nodeAt(pos) };
}

/** Puts a block on the empty line with the cursor, or else below the block it's in. */
export function placeBlock(
  editor: Editor,
  json: { type: string; [key: string]: unknown },
  /** Below this block instead. */
  below?: number,
) {
  const { state, view } = editor;
  const node = state.schema.nodeFromJSON(json);
  const { doc } = state;
  const here = lineAt(
    below === undefined
      ? state
      : { doc, selection: NodeSelection.create(doc, below) },
    json.type,
  );
  const empty = isBlank(here.node);
  const end = here.pos + (here.node?.nodeSize ?? 0);
  const at = empty ? here.pos : end;
  const tr = empty
    ? state.tr.replaceWith(at, end, node)
    : state.tr.insert(at, node);
  select(tr, at);
  view.dispatch(tr.scrollIntoView());
  view.focus();
}

/** The cursor goes to the first line in it, or selects it when there's none. */
function select(tr: Transaction, pos: number) {
  const node = tr.doc.nodeAt(pos);
  if (!node) return;
  const first = node.isAtom
    ? null
    : TextSelection.findFrom(tr.doc.resolve(pos + 1), 1, true);
  tr.setSelection(
    first && first.from < pos + node.nodeSize
      ? first
      : NodeSelection.create(tr.doc, pos),
  );
}

export function selectBlock(editor: Editor, pos: number) {
  editor.view.dispatch(
    editor.state.tr.setSelection(NodeSelection.create(editor.state.doc, pos)),
  );
  editor.view.focus();
}

export function setBlock(editor: Editor, pos: number, change: object) {
  const { tr } = editor.state;
  for (const [key, value] of Object.entries(change))
    tr.setNodeAttribute(pos, key, value);
  editor.view.dispatch(tr);
}

/** Where a block can go: past its neighbour, or out of its section or column at the edge. */
function step({ doc }: EditorState, pos: number, way: -1 | 1) {
  if (pos > doc.content.size) return null;
  const $pos = doc.resolve(pos);
  const node = $pos.nodeAfter;
  if (!node) return null;
  const next =
    way < 0 ? $pos.nodeBefore : doc.resolve(pos + node.nodeSize).nodeAfter;
  if (next)
    return way < 0 ? pos - next.nodeSize : pos + node.nodeSize + next.nodeSize;
  for (let depth = $pos.depth - 1; depth >= 0; depth--) {
    const host = $pos.node(depth).type.name;
    if (HOSTS.includes(host) && INSIDE[host].includes(node.type.name))
      return way < 0 ? $pos.before(depth + 1) : $pos.after(depth + 1);
  }
  return null;
}
export const canMove = (state: EditorState, pos: number, way: -1 | 1) =>
  step(state, pos, way) !== null;

export function moveBlock(editor: Editor, pos: number, way: -1 | 1) {
  const to = step(editor.state, pos, way);
  if (to !== null) moveTo(editor, pos, to);
}

const isBlank = (node?: Node | null) =>
  node?.type.name === "paragraph" && !node.childCount;

/** Takes a block out and puts it between two others; `to` is where that is before it moves. */
export function moveTo(
  editor: Editor,
  pos: number,
  to: number,
  /** Chooses it as a whole; otherwise the cursor stays where it is in the text. */
  choose = false,
) {
  const { state, view } = editor;
  const { doc, selection } = state;
  const node = doc.nodeAt(pos);
  if (!node || (to >= pos && to <= pos + node.nodeSize)) return;
  const tr = state.tr;
  // An empty column only has a line to write on, which makes room
  const { parent, parentOffset } = doc.resolve(to);
  const line = to - parentOffset;
  const alone =
    parent.childCount === 1 && isBlank(parent.firstChild) && line !== pos;
  const at = alone ? line : to;
  tr.replaceWith(at, alone ? line + 2 : at, node);
  const { from, to: end } = selection;
  const inside = from >= pos && end <= pos + node.nodeSize;
  const old = tr.mapping.map(pos, 1);
  tr.delete(old, old + node.nodeSize);
  // A column that's left empty gets a line again, so what's after it moves less
  const now = tr.mapping.slice(1).map(at, 1);
  const shift = now - pos;
  if (choose || (inside && selection instanceof NodeSelection))
    tr.setSelection(
      NodeSelection.create(tr.doc, choose ? now : selection.anchor + shift),
    );
  else if (inside)
    tr.setSelection(
      TextSelection.between(
        tr.doc.resolve(selection.anchor + shift),
        tr.doc.resolve(selection.head + shift),
      ),
    );
  view.dispatch(choose ? tr : tr.scrollIntoView());
  view.focus();
}

/** The same again, below it. */
export function copyBlock(editor: Editor, pos: number) {
  const { state, view } = editor;
  const node = state.doc.nodeAt(pos);
  if (!node) return;
  const at = pos + node.nodeSize;
  const tr = state.tr.insert(at, node.copy(node.content));
  tr.setSelection(NodeSelection.create(tr.doc, at));
  view.dispatch(tr.scrollIntoView());
  view.focus();
}

export function removeBlock(editor: Editor, pos: number) {
  const { state, view } = editor;
  const node = state.doc.nodeAt(pos);
  if (!node) return;
  const tr = state.tr.delete(pos, pos + node.nodeSize);
  tr.setSelection(TextSelection.near(tr.doc.resolve(tr.mapping.map(pos)), -1));
  view.dispatch(tr);
  view.focus();
}

/**
 * Keeps track of a block while something takes its time, like a photo uploading: writing goes
 * on meanwhile, and the block can move. `pos` is null once it's gone.
 */
export function follow(editor: Editor, start: number) {
  let pos: number | null = start;
  let node = editor.state.doc.nodeAt(start);
  const watch = ({ transaction }: { transaction: Transaction }) => {
    if (!transaction.docChanged) return;
    const { doc } = editor.state;
    const next = pos === null ? null : transaction.mapping.mapResult(pos);
    pos = next && !next.deletedAfter ? next.pos : null;
    // Moving takes it out and puts the same one back elsewhere
    if (pos === null || doc.nodeAt(pos)?.type !== node?.type) {
      pos = null;
      doc.descendants((n, at) => {
        if (n === node) pos = at;
        return pos === null;
      });
    }
    if (pos !== null) node = doc.nodeAt(pos);
  };
  editor.on("transaction", watch);
  return {
    get pos() {
      return editor.isDestroyed ? null : pos;
    },
    stop: () => editor.off("transaction", watch),
  };
}

/** Another layout. With fewer columns, what's in the last goes to the one before it. */
export function setLayout(
  editor: Editor,
  pos: number,
  layout: BlockAttrs<"columns">["layout"],
) {
  const { state, view } = editor;
  const node = state.doc.nodeAt(pos);
  if (!node) return;
  const columns = [...node.children];
  const count = columnsIn(layout);
  while (columns.length < count) {
    const empty = state.schema.nodes.column.createAndFill();
    if (!empty) return;
    columns.push(empty);
  }
  while (columns.length > count) {
    const [into, last] = columns.splice(-2);
    const blank = last.childCount === 1 && !last.firstChild?.content.size;
    columns.push(
      blank && !last.firstChild?.isAtom
        ? into
        : into.copy(into.content.append(last.content)),
    );
  }
  const tr = state.tr;
  if (columns.length === node.childCount)
    tr.setNodeAttribute(pos, "layout", layout);
  else {
    tr.replaceWith(
      pos,
      pos + node.nodeSize,
      node.type.create({ ...node.attrs, layout }, columns),
    );
    select(tr, pos);
  }
  view.dispatch(tr);
}

/** The questions of a block, with where each starts. */
export function questionsAt({ doc }: EditorState, pos: number) {
  const found: { pos: number; text: string }[] = [];
  const faq = pos < doc.content.size ? doc.nodeAt(pos) : null;
  if (faq?.type.name !== "faq") return found;
  faq.forEach((item, offset) => {
    found.push({
      pos: pos + 1 + offset,
      text: item.firstChild?.textContent ?? "",
    });
  });
  return found;
}

/** Adds an empty question at the end of a block, or below one of its questions. */
export function addQuestion(editor: Editor, faq: number, below?: number) {
  const { state, view } = editor;
  const list = state.doc.nodeAt(faq);
  const item = state.schema.nodes.faqItem.createAndFill();
  if (!list || !item) return;
  const at =
    below === undefined
      ? faq + list.nodeSize - 1
      : below + (state.doc.nodeAt(below)?.nodeSize ?? 0);
  const tr = state.tr.insert(at, item);
  select(tr, at);
  view.dispatch(tr.scrollIntoView());
  view.focus();
}
