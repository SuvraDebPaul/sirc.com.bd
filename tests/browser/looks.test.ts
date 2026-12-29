// tests/browser/looks.test.ts
// How words and lines of an article can look: that the buttons do what they say, that a save
// keeps it and lets nothing else through, and that visitors get the same.
import { history, undo } from "@tiptap/pm/history";
import { AllSelection, EditorState } from "@tiptap/pm/state";
import { Editor, getSchema } from "@tiptap/react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { clearLook } from "@/components/admin/shared/forms/clear-look";
import { EMOJI } from "@/components/admin/shared/forms/emoji";
import { extensionsFor } from "@/components/admin/shared/forms/rich-text-tools";
import { articleBlocks } from "@/components/admin/website/blocks/nodes";
import { colourLook, highlightLook } from "@/components/content/blocks/look";
import { RichText } from "@/components/content/rich-text";
import {
  headingsOf,
  plainText,
  type RichDoc,
  type RichMark,
  type RichNode,
  sanitizeDoc,
} from "@/lib/content/rich-text";
import { check, is, test } from "../helpers";
import { doc, line, opened, saved, words } from "./editor";

const html = (text: RichDoc) =>
  renderToStaticMarkup(createElement(RichText, { doc: text, products: [] }));
const marked = (text: string, ...marks: RichMark[]): RichNode => ({
  type: "text",
  text,
  marks,
});
const para = (...content: RichNode[]): RichNode => ({
  type: "paragraph",
  content,
});
/** Written down with the keys in order: which comes first doesn't matter. */
const inOrder = (value: unknown) =>
  JSON.stringify(value, (_, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(
          Object.entries(v).sort(([x], [y]) => (x < y ? -1 : 1)),
        )
      : v,
  );
const same = (what: string, a: unknown, b: unknown) =>
  is(what, inOrder(a), inOrder(b));

/** A real editor, only never put on a page. */
const write = (
  text: RichDoc,
  chosen: number | { from: number; to: number } = 1,
) => {
  const editor = new Editor({
    element: null,
    extensions: extensionsFor(articleBlocks),
    content: text,
  });
  editor.commands.setTextSelection(chosen);
  return editor;
};
const result = (editor: Editor) => {
  editor.state.doc.check();
  const text = sanitizeDoc(editor.getJSON());
  // The editor's own empty line at the end
  while (text.content.length > 1 && !text.content.at(-1)?.content)
    text.content.pop();
  return text.content;
};
const clear = (editor: Editor) =>
  editor.commands.command(({ state, dispatch }) => {
    if (dispatch) clearLook(state);
    return true;
  });

test(async () => {
  // ---- What a save lets through
  const red = { type: "colour", attrs: { tone: "red" } };
  const yellow = { type: "highlight", attrs: { tone: "yellow" } };
  const all = doc(
    para(
      { type: "text", text: "H" },
      marked("2", { type: "subscript" }),
      { type: "text", text: "O and m" },
      marked("2", { type: "superscript" }),
      marked(" red", red),
      marked(" marked", yellow),
      marked(" both", { type: "bold" }, yellow, red),
    ),
    { ...words("Right"), attrs: { align: "right" } },
    {
      type: "heading",
      attrs: { level: 4, align: "right" },
      content: [{ type: "text", text: "Small" }],
    },
    {
      type: "taskList",
      content: [
        { type: "taskItem", attrs: { checked: true }, content: [words("One")] },
        { type: "taskItem", content: [words("Two")] },
      ],
    },
  );
  same("A save keeps every look", sanitizeDoc(all), all);
  same("The editor gives it back unchanged", saved(opened(all)), all);
  same(
    "Other colours and made-up marks are dropped",
    sanitizeDoc(
      doc(
        para(
          marked("a", { type: "colour", attrs: { tone: "#ff00ff" } }),
          marked("b", { type: "highlight" }),
          marked("c", { type: "textStyle", attrs: { fontSize: "90px" } }),
          marked("d", { type: "constructor" }),
        ),
      ),
    ).content,
    [words("abcd")],
  );
  same(
    "A line is only in the middle or on the right",
    sanitizeDoc(doc({ ...words("x"), attrs: { align: "justify" } })).content,
    [words("x")],
  );
  same(
    "Only a real tick is one, and an item always has a line",
    sanitizeDoc(
      doc({
        type: "taskList",
        content: [
          { type: "taskItem", attrs: { checked: "yes" } },
          { type: "listItem", content: [words("Not here")] },
        ],
      }),
    ).content,
    [{ type: "taskList", content: [{ type: "taskItem", content: [line] }] }],
  );
  same(
    "A list with nothing in it is no list",
    sanitizeDoc(doc(words("a"), { type: "taskList" }, { type: "bulletList" }))
      .content,
    [words("a")],
  );
  check(
    "Small numbers stay part of the word when searched",
    plainText(all).startsWith("H2O and m2 red"),
    plainText(all),
  );

  // ---- What visitors get
  const page = html(all);
  check("H₂O and m²", page.includes("<sub>2</sub>") && page.includes("<sup>2"));
  check(
    "Coloured and marked words",
    page.includes(colourLook.red) && page.includes(highlightLook.yellow),
  );
  check(
    "The colour is inside the bold, which has one of its own",
    /<strong[^>]*><span class="text-primary"> both<\/span><\/strong>/.test(
      page,
    ),
    page,
  );
  check(
    "On the right, a heading too",
    /<p class="[^"]*text-right/.test(page) &&
      /<h4[^>]*class="[^"]*text-right/.test(page),
    page,
  );
  is("Two boxes to tick", page.split('type="checkbox"').length - 1, 2);
  is("One of them ticked", page.split('checked=""').length - 1, 1);
  check(
    "The words belong to their box",
    /<label[^>]*><input[^>]*><span[^>]*><span[^>]*>.*?One.*?<\/label>/.test(
      page,
    ),
  );

  // ---- The contents beside an article
  const heads = doc(
    ...["Safety first", "Safety first", "নিরাপত্তা", "Safety first 2", ""].map(
      (text): RichNode => ({
        type: "heading",
        attrs: { level: 2 },
        ...(text ? { content: [{ type: "text", text }] } : {}),
      }),
    ),
  );
  const ids = headingsOf(heads).map((h) => h.id);
  same("Every heading has a link of its own, in any language", ids, [
    "safety-first",
    "safety-first-2",
    "part-3",
    "safety-first-2-2",
  ]);
  same(
    "And the text has the same ones",
    [...html(heads).matchAll(/<h2 id="([^"]+)"/g)].map((m) => m[1]),
    ids,
  );

  // ---- The buttons
  const word = { from: 1, to: 4 };
  let e = write(doc(words("one two")), word);
  e.chain().setMark("colour", { tone: "grey" }).run();
  e.chain().setMark("colour", { tone: "red" }).run();
  same("One colour at a time", result(e), [
    para(marked("one", red), { type: "text", text: " two" }),
  ]);
  e.chain()
    .setTextSelection(2)
    .unsetMark("colour", { extendEmptyMarkRange: true })
    .run();
  same("No colour, with the cursor in the word", result(e), [words("one two")]);

  e = write(doc(words("one two")), word);
  e.chain().toggleMark("subscript").run();
  e.chain().toggleMark("superscript").run();
  same("Low or high, not both", result(e), [
    para(marked("one", { type: "superscript" }), {
      type: "text",
      text: " two",
    }),
  ]);

  e = write(doc(words("one two")), 3);
  e.chain().toggleList("taskList", "taskItem").run();
  same("A line becomes a checklist", result(e), [
    {
      type: "taskList",
      content: [{ type: "taskItem", content: [words("one two")] }],
    },
  ]);
  e.chain().toggleList("taskList", "taskItem").run();
  same("And a line again", result(e), [words("one two")]);

  const bullets = doc({
    type: "bulletList",
    content: ["a", "b"].map((t) => ({ type: "listItem", content: [words(t)] })),
  });
  e = write(bullets, { from: 3, to: 8 });
  e.chain().toggleList("taskList", "taskItem").run();
  is(
    "A bullet list becomes a checklist without losing a word",
    result(e)
      .map((n) => `${n.type}:${plainText(n)}`)
      .join(),
    "taskList:a b",
  );
  e.chain().toggleBulletList().run();
  is(
    "And a bullet list again",
    result(e)
      .map((n) => `${n.type}:${plainText(n)}`)
      .join(),
    "bulletList:a b",
  );

  // ---- Clear formatting
  const link = { type: "link", attrs: { href: "/contact" } };
  const messy = doc(
    {
      type: "heading",
      attrs: { level: 3, align: "center" },
      content: [marked("Head", { type: "italic" }, red)],
    },
    {
      type: "paragraph",
      attrs: { align: "right" },
      content: [
        marked("bold", { type: "bold" }),
        marked(" link", link, yellow),
      ],
    },
    {
      type: "bulletList",
      content: [
        { type: "listItem", content: [para(marked("item", { type: "bold" }))] },
      ],
    },
  );
  e = write(messy);
  e.commands.selectAll();
  clear(e);
  same("Everything chosen becomes plain; links and lists stay", result(e), [
    words("Head"),
    para({ type: "text", text: "bold" }, marked(" link", link)),
    {
      type: "bulletList",
      content: [{ type: "listItem", content: [words("item")] }],
    },
  ]);
  let state = EditorState.create({
    doc: opened(messy),
    selection: new AllSelection(opened(messy)),
    plugins: [history()],
  });
  state = state.apply(clearLook(state));
  undo(state, (tr) => {
    state = state.apply(tr);
  });
  same("One step takes it back", saved(state.doc), sanitizeDoc(messy));

  e = write(messy, 2);
  clear(e);
  same("With only the cursor it's that line", result(e), [
    words("Head"),
    ...sanitizeDoc(messy).content.slice(1),
  ]);

  e = write(doc(para(marked("abcdef", { type: "bold" }))), { from: 3, to: 5 });
  clear(e);
  same("Chosen words only", result(e), [
    para(
      marked("ab", { type: "bold" }),
      { type: "text", text: "cd" },
      marked("ef", { type: "bold" }),
    ),
  ]);

  // ---- Emoji
  is(
    "Every emoji is there once",
    new Set(EMOJI.map(([c]) => c)).size,
    EMOJI.length,
  );
  is(
    "With a name of its own",
    new Set(EMOJI.map(([, n]) => n)).size,
    EMOJI.length,
  );
  e = write(doc(words("ab")), 2);
  e.chain().insertContent({ type: "text", text: "⚠️" }).run();
  same("One goes where the cursor is", result(e), [words("a⚠️b")]);

  // ---- The other texts
  const plain = getSchema(extensionsFor());
  check(
    "Texts outside the blog don't have these",
    !("colour" in plain.marks) && !("taskList" in plain.nodes),
  );
});
