// src/components/admin/shared/forms/clear-look.ts
// "Clear formatting": the chosen words, or the whole line with the cursor, become plain text.
// Links stay, and so do lists and blocks: those are more than a look.
import type { EditorState, Transaction } from "@tiptap/pm/state";

export function clearLook({ selection, schema, tr }: EditorState): Transaction {
  const { $from, empty } = selection;
  if (empty && !$from.parent.isTextblock) return tr;
  const from = empty ? $from.start() : selection.from;
  const to = empty ? $from.end() : selection.to;
  for (const type of Object.values(schema.marks))
    if (type.name !== "link") tr.removeMark(from, to, type);
  tr.doc.nodesBetween(from, to, (node, pos) => {
    if (node.type === schema.nodes.heading)
      tr.setBlockType(pos, pos + node.nodeSize, schema.nodes.paragraph);
    else if (node.type === schema.nodes.paragraph && node.attrs.align)
      tr.setNodeAttribute(pos, "align", null);
  });
  return tr.setStoredMarks([]);
}
