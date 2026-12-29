// tests/browser/editor.ts
// An article in the editor, without a screen: for the tests of its blocks.
import { Node } from "@tiptap/pm/model";
import { EditorState, TextSelection } from "@tiptap/pm/state";
import { getSchema } from "@tiptap/react";
import {
  type Editor,
  extensionsFor,
} from "@/components/admin/shared/forms/rich-text-tools";
import { articleBlocks } from "@/components/admin/website/blocks/nodes";
import {
  plainText,
  type RichDoc,
  type RichNode,
  sanitizeDoc,
} from "@/lib/content/rich-text";

export const words = (text: string): RichNode => ({
  type: "paragraph",
  content: [{ type: "text", text }],
});
export const line = { type: "paragraph" };
export const doc = (...content: RichNode[]): RichDoc => ({
  type: "doc",
  content,
});

export const schema = getSchema(extensionsFor(articleBlocks));
/** What the editor makes of a text; throws when it doesn't fit its rules. */
export const opened = (text: RichDoc) => {
  const node = Node.fromJSON(schema, text);
  node.check();
  return node;
};
export const saved = (node: Node) => sanitizeDoc(node.toJSON());

/** An editor without a screen. */
export function editing(text: RichDoc, at?: number) {
  let state = EditorState.create({ schema, doc: opened(text) });
  const watching = new Set<(e: object) => void>();
  const view = {
    get state() {
      return state;
    },
    focus() {},
    dispatch(transaction: typeof state.tr) {
      state = state.apply(transaction);
      // Every step leaves a text that fits the rules
      state.doc.check();
      for (const tell of watching) tell({ transaction });
    },
  };
  const editor = {
    view,
    get state() {
      return state;
    },
    on: (_: string, f: (e: object) => void) => watching.add(f),
    off: (_: string, f: (e: object) => void) => watching.delete(f),
  } as unknown as Editor;
  if (at !== undefined)
    view.dispatch(state.tr.setSelection(TextSelection.create(state.doc, at)));
  return editor;
}
export const textOf = (editor: Editor) =>
  (editor.state.doc.toJSON() as RichDoc).content
    .map((n) => `${n.type}:${plainText(n)}`)
    .join(" | ");
/** The position of the first block of a kind, or of the one with these words. */
export const find = (editor: Editor, type: string, text?: string) => {
  let found = -1;
  editor.state.doc.descendants((n, pos) => {
    if (
      found < 0 &&
      n.type.name === type &&
      (text === undefined || n.textContent === text)
    )
      found = pos;
  });
  return found;
};
