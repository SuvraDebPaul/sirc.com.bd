// tests/website/blocks.test.ts
// Articles with blocks: that a save keeps them, which photos are cleaned up, what the lists and
// Google read from them, and that a new price reaches the articles that show the product.
import { tags } from "next/cache";
import {
  setProductStatus,
  setProductStock,
} from "@/lib/admin/catalogue/product-actions";
import { findProducts, productCards } from "@/lib/admin/website/block-actions";
import { savePost, showPost } from "@/lib/admin/website/post-actions";
import { getPostForEdit, listPosts } from "@/lib/admin/website/posts";
import { getProductCards } from "@/lib/catalog/data";
import {
  type ArticleValues,
  differs,
  fieldsOf,
  startValues,
} from "@/lib/content/article-copy";
import { youtubeId } from "@/lib/content/blocks";
import {
  headingsOf,
  imagesOf,
  isEmptyDoc,
  linkedProducts,
  plainText,
  questionsOf,
  type RichDoc,
  type RichNode,
  sanitizeDoc,
  shownProducts,
} from "@/lib/content/rich-text";
import { destroyed } from "@/lib/images/cloudinary";
import { prisma } from "@/lib/prisma";
import { check, form, is, save, test } from "../helpers";
import { labelsOf } from "../stubs/cache";

const labels = tags as unknown as Set<string>;
const photo = (n: string) =>
  `https://res.cloudinary.com/x/image/upload/v1/sirc/blog/blocks/${n}.jpg`;
const words = (text: string): RichNode => ({
  type: "paragraph",
  content: [{ type: "text", text }],
});
const doc = (...content: RichNode[]): RichDoc => ({ type: "doc", content });
const gallery = (...names: string[]): RichNode => ({
  type: "gallery",
  attrs: {
    photos: names.map((n) => ({ url: photo(n), caption: `Photo ${n}` })),
  },
});
const question = (q: string, a: string): RichNode => ({
  type: "faqItem",
  content: [
    { type: "faqQuestion", content: [{ type: "text", text: q }] },
    { type: "faqAnswer", content: [words(a)] },
  ],
});

test(async () => {
  const [one, two, other] = await prisma.product.findMany({
    where: { status: "ACTIVE", priceMode: "FIXED", stockStatus: "IN_STOCK" },
    orderBy: { slug: "asc" },
    take: 3,
  });
  const body = doc(
    {
      type: "section",
      attrs: { tone: "grey" },
      content: [
        {
          type: "heading",
          attrs: { level: 2 },
          content: [{ type: "text", text: "Inside a section" }],
        },
        {
          type: "columns",
          attrs: { layout: "1-1", align: "top" },
          content: [
            { type: "column", content: [gallery("a", "b")] },
            {
              type: "column",
              content: [{ type: "product", attrs: { slug: one.slug } }],
            },
          ],
        },
      ],
    },
    { type: "image", attrs: { src: photo("c"), alt: "C", title: "" } },
    {
      type: "button",
      attrs: { label: "See it", href: `/product/${two.slug}` },
    },
    { type: "faq", content: [question("How often?", "Once a year.")] },
  );

  /* ---------------------------------------------------------------- saving */
  const values: ArticleValues = {
    ...startValues(),
    title: "An article with blocks",
    excerpt: "Everything an article can have, in one article.",
    category: "Buying guide",
    coverImage: photo("cover"),
    body,
  };
  const formOf = (v: ArticleValues, more: Record<string, string> = {}) =>
    form({
      ...v,
      tags: v.tags.join(", "),
      body: JSON.stringify(v.body),
      ...more,
    });
  const made = await save(savePost({}, formOf(values, { intent: "publish" })));
  check("published", made.to && !made.error, made);
  const row = await prisma.post.findFirstOrThrow({
    where: { title: values.title },
  });
  const read = async () => {
    const post = await getPostForEdit(row.id);
    if (!post) throw new Error("the article is gone");
    return post;
  };
  const post = await read();
  is("status", post.status, "PUBLISHED");
  is("the blocks are kept", post.body, sanitizeDoc(body));
  is(
    "nothing to save when it's opened",
    differs(
      {
        at: 1,
        base: null,
        fields: fieldsOf(formOf(startValues(post))),
        uploads: [],
      },
      startValues(post),
    ),
    false,
  );
  const resave = async (next: RichDoc) => {
    const now = await read();
    return save(
      savePost(
        {},
        formOf(
          { ...startValues(now), body: next },
          {
            id: row.id,
            intent: "save",
            updatedAt: now.updatedAt.toISOString(),
          },
        ),
      ),
    );
  };

  /* ---------------------------------------------------- photos in the blocks */
  is(
    "every photo in it",
    imagesOf(post.body).sort(),
    ["a", "b", "c"].map(photo),
  );
  destroyed.length = 0;
  await resave(post.body);
  is("saved again: no photo deleted", destroyed.splice(0), []);
  const without = JSON.parse(JSON.stringify(post.body)) as RichDoc;
  const pictures = without.content[0].content?.[1].content?.[0].content?.[0];
  if (pictures?.attrs)
    pictures.attrs.photos = [{ url: photo("a"), caption: "" }];
  await resave(without);
  is("one out of the gallery: only that one goes", destroyed.splice(0), [
    "sirc/blog/blocks/b",
  ]);

  /* ------------------------------------------------- what others read of it */
  is("headings in sections are in the contents", headingsOf(post.body), [
    { id: "inside-a-section", text: "Inside a section" },
  ]);
  is("products it shows", shownProducts(post.body), [one.slug]);
  is("products it links to", linkedProducts(post.body), [two.slug]);
  is(
    "questions",
    questionsOf(post.body).map((q) => [
      q.question,
      q.answer.content.map(plainText).join(" "),
    ]),
    [["How often?", "Once a year."]],
  );
  check("found by its words", plainText(post.body).includes("See it"));

  /* -------------------------------------------------- the product in the text */
  const { labels: onPage, result } = await labelsOf(() =>
    getProductCards([one.slug]),
  );
  is("shown with its price", result[0]?.price, Number(one.price));
  const touches = async (change: () => Promise<unknown>) => {
    labels.clear();
    await change();
    return [...labels].some((l) => onPage.has(l));
  };
  is(
    "its availability changes: refreshed",
    await touches(() => setProductStock(one.id, "OUT_OF_STOCK")),
  );
  is(
    "and shown",
    (await getProductCards([one.slug]))[0]?.stockStatus,
    "OUT_OF_STOCK",
  );
  is(
    "another product's: not refreshed",
    await touches(() => setProductStock(other.id, "OUT_OF_STOCK")),
    false,
  );
  is(
    "off the website: refreshed",
    await touches(() => setProductStatus(one.id, "DRAFT")),
  );
  is("and not shown any more", await getProductCards([one.slug]), []);
  is(
    "back again: refreshed",
    await touches(() => setProductStatus(one.id, "ACTIVE")),
  );
  is(
    "in the order they're asked for",
    (await getProductCards([two.slug, one.slug])).map((p) => p.slug),
    [two.slug, one.slug],
  );

  /* ------------------------------------------------------- choosing a product */
  const recent = await findProducts("");
  check("something to pick from right away", recent.length > 0);
  check(
    "found by model",
    (await findProducts(one.name)).some((p) => p.id === one.slug),
  );
  await prisma.product.update({
    where: { id: other.id },
    data: { status: "DRAFT" },
  });
  is(
    "one that isn't on the website can't be picked",
    (await findProducts(other.name)).some((p) => p.id === other.slug),
    false,
  );
  is(
    "its card isn't sent either",
    (await productCards([other.slug, one.slug, "nothing"])).map((p) => p.slug),
    [one.slug],
  );
  is("asked for none", await productCards([]), []);

  /* ----------------------------------------------------- only blocks, no words */
  const only = async (node: RichNode) => {
    await prisma.post.update({
      where: { id: row.id },
      data: { body: sanitizeDoc(doc(node)) as object, status: "DRAFT" },
    });
    const { rows } = await listPosts();
    const listed = rows.find((r) => r.id === row.id)?.gaps.map((g) => g.label);
    const shown = (await showPost(row.id, true)) as { error?: string };
    return [listed, shown.error ? "refused" : "shown"];
  };
  is(
    "a product is enough",
    await only({ type: "product", attrs: { slug: one.slug } }),
    [[], "shown"],
  );
  is(
    "a video too, though it leads to no product",
    await only({ type: "video", attrs: { id: "dQw4w9WgXcQ" } }),
    [["Product links"], "shown"],
  );
  is("a gallery too", await only(gallery("a")), [["Product links"], "shown"]);
  is("an empty gallery isn't", await only({ type: "gallery" }), [
    ["Text"],
    "refused",
  ]);
  for (const node of [
    { type: "paragraph" },
    { type: "section", content: [{ type: "paragraph" }] },
    { type: "video" },
    { type: "product" },
    { type: "faq", content: [question("", "")] },
  ])
    check(
      `empty: ${node.type}`,
      isEmptyDoc(sanitizeDoc(doc(node))),
      sanitizeDoc(doc(node)),
    );

  /* ----------------------------------------------------------------- links */
  const id = "dQw4w9WgXcQ";
  for (const link of [
    `https://www.youtube.com/watch?v=${id}`,
    `https://www.youtube.com/watch?app=desktop&v=${id}&t=42s`,
    `https://youtu.be/${id}?si=abc`,
    `youtu.be/${id}`,
    `https://m.youtube.com/watch?v=${id}`,
    `https://www.youtube.com/shorts/${id}`,
    `https://www.youtube.com/embed/${id}`,
    `https://www.youtube.com/live/${id}?feature=share`,
    ` ${id} `,
  ])
    is(`video: ${link}`, youtubeId(link), id);
  for (const link of [
    "",
    "https://www.youtube.com/@fluke",
    "https://vimeo.com/123456789",
    `https://evil.example/watch?v=${id}`,
    "javascript:alert(1)",
  ])
    is(`no video: ${link}`, youtubeId(link), "");
  const unsafe = JSON.stringify(
    sanitizeDoc(
      doc(
        { type: "button", attrs: { label: "x", href: "javascript:alert(1)" } },
        { type: "video", attrs: { id: '"><script>' } },
        { type: "product", attrs: { slug: "../admin" } },
        {
          type: "gallery",
          attrs: { photos: [{ url: "javascript:alert(1)", caption: "" }] },
        },
      ),
    ),
  );
  check(
    "nothing unsafe is saved",
    !/javascript|script>|\.\.\//.test(unsafe),
    unsafe,
  );
});
