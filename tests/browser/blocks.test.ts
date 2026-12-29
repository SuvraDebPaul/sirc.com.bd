// tests/browser/blocks.test.ts
// The blocks of an article in the editor and on the website: that both agree with what a save
// lets through, that adding and moving them loses nothing, and what visitors get.

import { NodeSelection } from "@tiptap/pm/state";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  addQuestion,
  blocksAt,
  canMove,
  follow,
  moveBlock,
  placeBlock,
  removeBlock,
  selectBlock,
  setBlock,
  setLayout,
} from "@/components/admin/website/blocks/tree";
import { RichText } from "@/components/content/rich-text";
import { FaqFromText } from "@/components/seo/json-ld";
import type { ProductCard } from "@/lib/catalog/types";
import {
  plainText,
  type RichDoc,
  type RichNode,
  sanitizeDoc,
} from "@/lib/content/rich-text";
import { prisma } from "@/lib/prisma";
import { check, is, test } from "../helpers";
import {
  doc,
  editing,
  find,
  line,
  opened,
  saved,
  textOf,
  words,
} from "./editor";

const html = (text: RichDoc, products: ProductCard[] = []) =>
  renderToStaticMarkup(createElement(RichText, { doc: text, products }));

const photo = "https://res.cloudinary.com/demo/image/upload/v1/a.jpg";
const meter: ProductCard = {
  slug: "fluke-376",
  name: "FLUKE 376 Clamp Meter",
  brand: { name: "FLUKE", slug: "fluke" },
  category: { name: "Clamp meters", slug: "clamp-meters" },
  topSlug: "electrical",
  priceMode: "FIXED",
  price: 45000,
  compareAtPrice: null,
  stockStatus: "IN_STOCK",
  image: photo,
};
const cell = (type: string, text: string, attrs = {}): RichNode => ({
  type,
  attrs: { colspan: 1, rowspan: 1, ...attrs },
  content: [words(text)],
});

/** One of each, as a save stores them. */
const every = sanitizeDoc(
  doc(
    words("First"),
    {
      type: "section",
      attrs: { tone: "dark" },
      content: [
        {
          type: "heading",
          attrs: { level: 2 },
          content: [{ type: "text", text: "In a section" }],
        },
        {
          type: "columns",
          attrs: { layout: "1-2", align: "center" },
          content: [
            { type: "column", content: [words("Left")] },
            {
              type: "column",
              content: [{ type: "product", attrs: { slug: meter.slug } }],
            },
          ],
        },
      ],
    },
    {
      type: "image",
      attrs: { src: photo, alt: "A meter", title: "", size: "small" },
    },
    {
      type: "gallery",
      attrs: { photos: [{ url: photo, caption: "At work" }], across: "2" },
    },
    { type: "video", attrs: { id: "dQw4w9WgXcQ", title: "How it works" } },
    {
      type: "button",
      attrs: { label: "See all", href: "/products", look: "outline" },
    },
    {
      type: "notice",
      attrs: { kind: "warning", title: "" },
      content: [words("Switch it off first.")],
    },
    {
      type: "faq",
      content: [
        {
          type: "faqItem",
          content: [
            { type: "faqQuestion", content: [{ type: "text", text: "Why?" }] },
            { type: "faqAnswer", content: [words("Because.")] },
          ],
        },
      ],
    },
    {
      type: "table",
      content: [
        {
          type: "tableRow",
          content: [cell("tableHeader", "Model"), cell("tableHeader", "Amps")],
        },
        {
          type: "tableRow",
          content: [
            cell("tableHeader", "376"),
            cell("tableCell", "1000", { align: "right" }),
          ],
        },
      ],
    },
    { type: "quotation", attrs: { product: meter.slug } },
  ),
);

test(async () => {
  /* --------------------------------------------- the editor and the save */
  is("one of each: the editor changes nothing", saved(opened(every)), every);
  is(
    "every kind of block is in it",
    ["section", "columns", "gallery", "video", "button", "notice", "faq"]
      .concat("table", "product", "quotation", "image")
      .filter((type) => !JSON.stringify(every).includes(`"type":"${type}"`)),
    [],
  );
  const posts = await prisma.post.findMany({
    select: { slug: true, body: true },
  });
  is(
    "every article opens, and saves as it was",
    posts
      .filter(({ body }) => {
        const clean = sanitizeDoc(body);
        return (
          JSON.stringify(saved(opened(clean))) !== JSON.stringify(clean) ||
          JSON.stringify(sanitizeDoc(clean)) !== JSON.stringify(clean)
        );
      })
      .map((p) => p.slug),
    [],
  );
  const texts = [
    ...posts,
    ...(await prisma.fieldActivity.findMany({ select: { body: true } })),
    ...(await prisma.legalPage.findMany({ select: { body: true } })),
  ].map((row) => row.body);
  is(
    "the words of everything already written stay the same",
    texts.filter((t) => plainText(t as RichDoc) !== plainText(sanitizeDoc(t)))
      .length,
    0,
  );
  // Whatever is sent, the editor can open what's saved of it
  const odd: RichNode[] = [
    { type: "section" },
    { type: "section", content: [{ type: "section", content: [words("x")] }] },
    { type: "columns" },
    { type: "columns", content: [{ type: "column" }] },
    {
      type: "columns",
      attrs: { layout: "1-1" },
      content: ["a", "b", "c", "d"].map((t) => ({
        type: "column",
        content: [words(t)],
      })),
    },
    {
      type: "columns",
      content: [
        { type: "column", content: [{ type: "columns" }] },
        { type: "column", content: [words("kept")] },
      ],
    },
    { type: "notice", content: [{ type: "image", attrs: { src: photo } }] },
    { type: "faq" },
    { type: "faq", content: [{ type: "faqItem" }] },
    {
      type: "faq",
      content: [
        {
          type: "faqItem",
          content: [
            { type: "faqAnswer", content: [words("answer")] },
            { type: "faqQuestion", content: [{ type: "text", text: "q" }] },
          ],
        },
      ],
    },
    { type: "table" },
    { type: "table", content: [{ type: "tableRow" }] },
    {
      type: "table",
      content: [{ type: "tableRow", content: [{ type: "tableCell" }] }],
    },
    { type: "gallery", attrs: { photos: "no" } },
    { type: "product" },
    { type: "column", content: [words("alone")] },
    { type: "blockquote" },
  ];
  for (const node of odd) {
    const name = JSON.stringify(node).slice(0, 90);
    try {
      const clean = sanitizeDoc(doc(node));
      is(`opens: ${name}`, saved(opened(clean)), clean);
    } catch (e) {
      check(`opens: ${name}`, false, (e as Error).message);
    }
  }

  /* ----------------------------------------------------- adding and moving */
  const three = doc(words("One"), words("Two"), words("Three"));
  let e = editing(three, 7);
  placeBlock(e, { type: "notice", content: [line] });
  is(
    "below the line with the cursor",
    textOf(e),
    "paragraph:One | paragraph:Two | notice: | paragraph:Three",
  );
  is(
    "the cursor is in it",
    blocksAt(e.state).map((b) => b.type),
    ["notice"],
  );
  placeBlock(e, { type: "image", attrs: { src: photo } });
  is(
    "a photo doesn't fit in a tip, so it goes below",
    textOf(e),
    "paragraph:One | paragraph:Two | notice: | image: | paragraph:Three",
  );
  check("and is selected", e.state.selection instanceof NodeSelection);
  moveBlock(e, e.state.selection.from, -1);
  moveBlock(e, e.state.selection.from, -1);
  is(
    "up twice",
    textOf(e),
    "paragraph:One | image: | paragraph:Two | notice: | paragraph:Three",
  );
  is(
    "still selected",
    blocksAt(e.state).map((b) => b.type),
    ["image"],
  );
  moveBlock(e, e.state.selection.from, -1);
  is("the first can't go up", canMove(e.state, 0, -1), false);
  is("but down", canMove(e.state, 0, 1), true);
  removeBlock(e, 0);
  is(
    "removed",
    textOf(e),
    "paragraph:One | paragraph:Two | notice: | paragraph:Three",
  );

  e = editing(doc(line), 1);
  placeBlock(e, { type: "section", content: [line] });
  is("on an empty line: in its place", e.state.doc.childCount, 1);
  placeBlock(e, {
    type: "columns",
    content: [
      { type: "column", content: [line] },
      { type: "column", content: [line] },
    ],
  });
  is(
    "in the section",
    blocksAt(e.state).map((b) => b.type),
    ["section", "columns"],
  );
  placeBlock(e, { type: "button" });
  is(
    "in the first column",
    blocksAt(e.state).map((b) => b.type),
    ["section", "columns", "button"],
  );
  placeBlock(e, {
    type: "columns",
    content: [
      { type: "column", content: [words("a")] },
      { type: "column", content: [words("b")] },
    ],
  });
  is(
    "columns don't go in columns, but below them",
    e.state.doc.firstChild?.children.map((n) => n.type.name),
    ["columns", "columns"],
  );
  const button = find(e, "button");
  selectBlock(e, button);
  moveBlock(e, button, 1);
  is(
    "out of its column at the end",
    e.state.doc.firstChild?.children.map((n) => n.type.name),
    ["columns", "button", "columns"],
  );
  is(
    "what it left has a line to write on",
    e.state.doc.firstChild?.firstChild?.firstChild?.children.map(
      (n) => `${n.type.name}:${n.childCount}`,
    ),
    ["paragraph:0"],
  );
  const section = find(e, "section");
  selectBlock(e, section);
  is("a section can't go anywhere alone", canMove(e.state, section, 1), false);

  /* --------------------------------------------------------------- layouts */
  const columns = (layout: string, ...texts: string[]) =>
    doc({
      type: "columns",
      attrs: { layout, align: "top" },
      content: texts.map((t) => ({ type: "column", content: [words(t)] })),
    });
  e = editing(columns("1-1", "a", "b"), 3);
  setLayout(e, 0, "2-1");
  is(
    "the same number: only the layout",
    saved(e.state.doc),
    columns("2-1", "a", "b"),
  );
  setLayout(e, 0, "1-1-1");
  is("a third", e.state.doc.firstChild?.childCount, 3);
  setLayout(e, 0, "1-2");
  is(
    "an empty one goes away again",
    saved(e.state.doc),
    columns("1-2", "a", "b"),
  );
  e = editing(columns("1-1-1", "a", "b", "c"), 3);
  setLayout(e, 0, "1-1");
  is(
    "what's in the third moves to the second",
    e.state.doc.firstChild?.children.map((n) => n.textContent),
    ["a", "bc"],
  );

  /* ------------------------------------------- a photo that's on its way */
  e = editing(
    doc(words("One"), { type: "gallery" }, words("Two"), words("Three")),
    1,
  );
  const block = follow(e, find(e, "gallery"));
  e.view.dispatch(e.state.tr.insertText("Written meanwhile. ", 1));
  is("followed while writing", block.pos, find(e, "gallery"));
  moveBlock(e, find(e, "gallery"), 1);
  is("and when it's moved", block.pos, find(e, "gallery"));
  if (block.pos !== null)
    setBlock(e, block.pos, { photos: [{ url: photo, caption: "" }] });
  check(
    "the photo arrives in it",
    JSON.stringify(saved(e.state.doc)).includes(photo),
  );
  moveBlock(e, find(e, "gallery"), -1);
  is("also after that", block.pos, find(e, "gallery"));
  removeBlock(e, find(e, "gallery"));
  is("gone with the block", block.pos, null);
  block.stop();

  e = editing(sanitizeDoc(doc(every.content[7])), 3);
  addQuestion(e, 0);
  is("a second question", e.state.doc.firstChild?.childCount, 2);
  is(
    "the cursor is in it",
    e.state.selection.$from.parent.type.name,
    "faqQuestion",
  );
  moveBlock(e, find(e, "faqItem", ""), -1);
  is(
    "questions change places",
    e.state.doc.firstChild?.children.map((n) => n.textContent),
    ["", "Why?Because."],
  );

  /* ---------------------------------------------------------- on the website */
  const page = html(every, [meter]);
  const has = (what: string, part: string | RegExp) =>
    check(
      what,
      typeof part === "string" ? page.includes(part) : part.test(page),
    );
  has("section heading in the contents", 'id="in-a-section"');
  has("product: name", "FLUKE 376 Clamp Meter");
  has("product: price", "৳45,000");
  has("product: link", 'href="/product/fluke-376"');
  has("gallery opens the large photo", /href="[^"]*w_1920[^"]*a\.jpg"/);
  has(
    "video: a button, no player yet",
    /<button[^>]*aria-label="Play: How it works"/,
  );
  check("video: nothing of YouTube's player", !page.includes("<iframe"));
  has("button", /<a[^>]*href="\/products"[^>]*><span[^>]*>See all/);
  has("warning has its usual heading", />Warning<\/p>/);
  has("question", /<summary[^>]*>Why\?/);
  has("table head", /<thead[^>]*>.*scope="col"[^>]*>.*Model/);
  has("row head", /<th scope="row"[^>]*>.*376/);
  has("numbers to the right", /<td[^>]*text-right[^>]*>.*1000/);
  has("quotation, with the product", 'href="/request-quote?product=fluke-376"');
  check("none of the editor's marks", !/data-block|contenteditable/.test(page));

  const faq = renderToStaticMarkup(createElement(FaqFromText, { doc: every }));
  check(
    "Google gets the questions",
    faq.includes('"name":"Why?"') && faq.includes('"text":"Because."'),
    faq,
  );
  is(
    "a product that's gone isn't shown",
    html(doc({ type: "product", attrs: { slug: "gone" } })).includes("gone"),
    false,
  );
  const unfinished = html(
    doc(
      { type: "gallery" },
      { type: "video" },
      { type: "product" },
      { type: "button", attrs: { label: "Nowhere" } },
      {
        type: "faq",
        content: [
          {
            type: "faqItem",
            content: [
              { type: "faqQuestion" },
              { type: "faqAnswer", content: [line] },
            ],
          },
        ],
      },
    ),
  );
  check(
    "nothing unfinished is shown",
    /^<div[^>]*><\/div>$/.test(unfinished),
    unfinished,
  );
});
