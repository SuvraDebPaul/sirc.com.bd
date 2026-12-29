// tests/browser/visual.test.ts
// Changing an article visually: which block is under the mouse, where a dragged one may go and
// that nothing gets lost on the way, and that other tabs with the article hear of a save.

import { NodeSelection } from "@tiptap/pm/state";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { Editor } from "@/components/admin/shared/forms/rich-text-tools";
import {
  chosenAt,
  copyBlock,
  moveTo,
  placeBlock,
  selectBlock,
} from "@/components/admin/website/blocks/tree";
import {
  blockAt,
  dropAt,
  type RectOf,
} from "@/components/admin/website/visual/drop";
import { RichText } from "@/components/content/rich-text";
import { hearSaved, tellSaved } from "@/lib/content/article-copy";
import { HOSTS } from "@/lib/content/blocks";
import {
  isStepList,
  plainText,
  type RichDoc,
  type RichNode,
  sanitizeDoc,
} from "@/lib/content/rich-text";
import { check, is, test } from "../helpers";
import { doc, editing, find, line, words } from "./editor";

const section = (...content: RichNode[]): RichNode => ({
  type: "section",
  content,
});
const columns = (...each: RichNode[][]): RichNode => ({
  type: "columns",
  content: each.map((content) => ({ type: "column", content })),
});
const space = { type: "space", attrs: { size: "large" } };

/**
 * Draws a text as boxes: every line is 20 high with 20 between them, a section has 20 around
 * what's in it, and columns stand beside each other. 600 wide.
 */
function drawn(editor: Editor): RectOf {
  const rects = new Map<number, ReturnType<RectOf>>();
  const { doc } = editor.state;
  type Node = typeof doc;
  const stack = (node: Node, start: number, x: number[], top: number) => {
    let y = top;
    node.forEach((child, offset) => {
      const bottom = draw(child, start + offset, x, y);
      y = bottom + 20;
    });
    return y - 20;
  };
  const draw = (node: Node, pos: number, x: number[], top: number): number => {
    const [left, right] = x;
    let bottom = top + 20;
    if (node.type.name === "section")
      bottom = stack(node, pos + 1, [left + 20, right - 20], top + 20) + 20;
    if (node.type.name === "columns") {
      const wide = (right - left) / node.childCount;
      const ends: number[] = [];
      node.forEach((column, offset, i) => {
        const at = pos + 1 + offset;
        const across = [left + i * wide, left + (i + 1) * wide - 20];
        const end = stack(column, at + 1, across, top);
        rects.set(at, { top, bottom: end, left: across[0], right: across[1] });
        ends.push(end);
      });
      bottom = Math.max(...ends);
    }
    rects.set(pos, { top, bottom, left, right });
    return bottom;
  };
  stack(doc, 0, [0, 600], 0);
  return (pos) => rects.get(pos) ?? null;
}

test(async () => {
  /* --------------------------------------------------- what's under the mouse */
  // one 0-20, section 40-140 (in 60-80, two 100-120), columns 160-220
  // (left 0-280: a 160-180, b 200-220; right 300-580: c 160-180), last 240-260
  const start = doc(
    words("one"),
    section(words("in"), words("two")),
    columns([words("a"), words("b")], [words("c")]),
    words("last"),
  );
  const e = editing(start);
  const rectOf = drawn(e);
  const under = (x: number, y: number) => {
    const pos = blockAt(e.state.doc, { x, y }, rectOf);
    const node = pos === null ? null : e.state.doc.nodeAt(pos);
    return node ? `${node.type.name}:${node.textContent}` : null;
  };
  is("a line", under(10, 10), "paragraph:one");
  is("between two blocks: none", under(10, 30), null);
  is("a line in a section", under(100, 110), "paragraph:two");
  is("the edge of a section", under(5, 110), "section:intwo");
  is("a line in the second column", under(400, 170), "paragraph:c");
  is("below a short column: the columns", under(400, 210), "columns:abc");

  /* ------------------------------------------------------- where it would go */
  /** Drags the block with these words to a point; gives the text after it. */
  const drag = (text: RichDoc, type: string, said: string, at: number[]) => {
    const editor = editing(text);
    const from = find(editor, type, said);
    const place = dropAt(
      editor.state.doc,
      from,
      { x: at[0], y: at[1] },
      drawn(editor),
    );
    if (!place) return null;
    moveTo(editor, from, place.to, true);
    const { selection } = editor.state;
    is(
      `${said || type} to ${at}: chosen after it`,
      selection instanceof NodeSelection && selection.node.textContent,
      said,
    );
    return JSON.stringify(outline(editor.state.doc.toJSON()));
  };
  /** Only the words, with brackets around what's in a section or column. */
  const outline = (node: RichNode): unknown =>
    [...HOSTS, "columns"].includes(node.type)
      ? (node.content ?? []).map(outline)
      : plainText(node) || node.type;
  const after = (...text: unknown[]) => JSON.stringify(text);

  is(
    "to the end",
    drag(start, "paragraph", "one", [10, 400]),
    after(["in", "two"], [["a", "b"], ["c"]], "last", "one"),
  );
  is(
    "to the start",
    drag(start, "paragraph", "last", [10, 0]),
    after("last", "one", ["in", "two"], [["a", "b"], ["c"]]),
  );
  is(
    "into a section, between its lines",
    drag(start, "paragraph", "one", [100, 90]),
    after(["in", "one", "two"], [["a", "b"], ["c"]], "last"),
  );
  is(
    "at the edge of a section: before it",
    drag(start, "paragraph", "last", [100, 45]),
    after("one", "last", ["in", "two"], [["a", "b"], ["c"]]),
  );
  is(
    "under a line in the second column",
    drag(start, "paragraph", "one", [400, 205]),
    after(
      ["in", "two"],
      [
        ["a", "b"],
        ["c", "one"],
      ],
      "last",
    ),
  );
  is(
    "out of a column",
    drag(start, "paragraph", "b", [10, 5]),
    after("b", "one", ["in", "two"], [["a"], ["c"]], "last"),
  );
  is(
    "from one column to the other",
    drag(start, "paragraph", "a", [500, 175]),
    after("one", ["in", "two"], [["b"], ["c", "a"]], "last"),
  );
  is(
    "the last line of a column leaves an empty one",
    drag(start, "paragraph", "c", [10, 5]),
    after("c", "one", ["in", "two"], [["a", "b"], ["paragraph"]], "last"),
  );
  is(
    "into an empty column: its empty line makes room",
    drag(
      doc(words("one"), columns([words("a")], [line]), words("last")),
      "paragraph",
      "one",
      [400, 52],
    ),
    after([["a"], ["one"]], "last"),
  );
  is(
    "columns go into a section",
    drag(start, "columns", "abc", [100, 90]),
    after("one", ["in", [["a", "b"], ["c"]], "two"], "last"),
  );
  is(
    "a section doesn't go into a column",
    drag(start, "section", "intwo", [400, 205]),
    after("one", [["a", "b"], ["c"]], ["in", "two"], "last"),
  );
  is(
    "a section doesn't go into itself",
    drag(start, "section", "intwo", [100, 90]),
    null,
  );
  is("where it is already", drag(start, "paragraph", "one", [10, 12]), null);

  const line1 = dropAt(e.state.doc, 0, { x: 100, y: 90 }, rectOf);
  is(
    "the line that shows it is between the two",
    line1 && [line1.top, line1.left, line1.right],
    [90, 20, 580],
  );

  /* ------------------------------------------------------ choosing and copying */
  const chosen = editing(start, 2);
  check("the cursor in a line chooses nothing", !chosenAt(chosen.state));
  selectBlock(chosen, find(chosen, "paragraph", "one"));
  is("a line chosen as a whole", chosenAt(chosen.state)?.type, "paragraph");
  copyBlock(chosen, find(chosen, "section"));
  is(
    "a copy below it",
    chosen.state.doc.children.map((n) => n.textContent),
    ["one", "intwo", "intwo", "abc", "last"],
  );
  is("the copy is chosen", chosenAt(chosen.state)?.type, "section");
  selectBlock(chosen, find(chosen, "paragraph", "a"));
  placeBlock(chosen, words("new"));
  is(
    "added below the chosen one, in its column",
    chosen.state.doc
      .nodeAt(find(chosen, "column"))
      ?.children.map((n) => n.textContent),
    ["a", "new", "b"],
  );

  /* ------------------------------------------------------ space and centring */
  const kept = sanitizeDoc(
    doc(
      { ...words("middle"), attrs: { align: "center" } },
      { ...words("strange"), attrs: { align: "justify" } },
      {
        type: "heading",
        attrs: { level: 2, align: "center" },
        content: [{ type: "text", text: "Head" }],
      },
      space,
      { type: "space", attrs: { size: "9999px" } },
      {
        type: "section",
        attrs: { tone: "dark", room: "large" },
        content: [line],
      },
    ),
  );
  is(
    "only what's known is saved",
    kept.content.map((n) => n.attrs ?? null),
    [
      { align: "center" },
      null,
      { level: 2, align: "center" },
      { size: "large" },
      { size: "medium" },
      { tone: "dark", room: "large" },
    ],
  );
  is(
    "and it's the same after the editor",
    sanitizeDoc(editing(kept).state.doc.toJSON()),
    kept,
  );
  const page = renderToStaticMarkup(createElement(RichText, { doc: kept }));
  check("a centred line", page.includes('<p class="text-center">middle'), page);
  check("a centred heading", /<h2[^>]*text-center/.test(page), page);
  check(
    "room between blocks",
    /<div aria-hidden="true" class="h-20"/.test(page),
  );

  /* --------------------------------------------------------- numbered steps */
  const item = (text: string, bold = true): RichNode => ({
    type: "listItem",
    content: [
      {
        type: "paragraph",
        content: [
          { type: "text", text, ...(bold && { marks: [{ type: "bold" }] }) },
        ],
      },
    ],
  });
  const list = (...content: RichNode[]) => ({ type: "orderedList", content });
  is(
    "steps: every point starts in bold",
    [
      list(item("One"), item("Two")),
      list(item("One"), item("Two", false)),
      list(item("One")),
    ].map(isStepList),
    [true, false, false],
  );

  /* ------------------------------------------------------------- other tabs */
  const heard: string[] = [];
  const stop = [
    hearSaved("a", (news) => heard.push(`a ${news}`)),
    hearSaved(undefined, (news) => heard.push(`new ${news}`)),
  ];
  tellSaved("a", "later");
  tellSaved("b", "other");
  tellSaved(undefined, "its-id");
  await new Promise((done) => setTimeout(done, 200));
  for (const s of stop) s();
  is("only of the same article", heard.sort(), ["a later", "new its-id"]);
});
