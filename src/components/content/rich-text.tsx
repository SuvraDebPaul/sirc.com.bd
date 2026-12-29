// src/components/content/rich-text.tsx
// Shows rich text written in the back-office editor. Server component: visitors get plain
// HTML, none of the editor's code. Only what sanitizeDoc() allows is ever stored. The blocks of
// an article are in ./blocks.
import Link from "next/link";
import type { ReactNode } from "react";
import type { ProductCard } from "@/lib/catalog/types";
import { blockAttrs, PHOTO_SIZES } from "@/lib/content/blocks";
import {
  alignOf,
  headingIds,
  isStepList,
  plainText,
  type RichDoc,
  type RichMark,
  type RichNode,
} from "@/lib/content/rich-text";
import { isSafeHref } from "@/lib/content/safe-urls";
import { isCloudinaryUrl, photoUrl } from "@/lib/images/cloudinary-url";
import { cn } from "@/lib/utils";
import { ButtonBlock } from "./blocks/button";
import { GalleryBlock } from "./blocks/gallery";
import {
  alignLook,
  checkLook,
  colourLook,
  columnLook,
  columnsFrame,
  columnsLook,
  highlightLook,
  noticeLook,
  PHOTO_WIDTH,
  SPACE,
  sectionLook,
  spaceLook,
  tableLook,
} from "./blocks/look";
import { ProductBlock } from "./blocks/product";
import { QuotationBlock } from "./blocks/quotation";
import { VideoBlock } from "./blocks/video";
import { Faqs } from "./faqs";

const WIDTHS = [480, 768, 1200, 1600];

function withMarks(text: string, marks: RichMark[] | undefined, key: string) {
  let out: ReactNode = text;
  // Its colour first: bold words have one of their own
  const first = marks?.find((m) => m.type === "colour");
  for (const mark of [
    ...(first ? [first] : []),
    ...(marks ?? []).filter((m) => m !== first),
  ]) {
    switch (mark.type) {
      case "colour":
      case "highlight": {
        const looks: Record<string, string> =
          mark.type === "colour" ? colourLook : highlightLook;
        out = <span className={looks[String(mark.attrs?.tone)]}>{out}</span>;
        break;
      }
      case "subscript":
        out = <sub>{out}</sub>;
        break;
      case "superscript":
        out = <sup>{out}</sup>;
        break;
      case "bold":
        out = <strong className="font-semibold text-foreground">{out}</strong>;
        break;
      case "italic":
        out = <em>{out}</em>;
        break;
      case "underline":
        out = <u>{out}</u>;
        break;
      case "strike":
        out = <s>{out}</s>;
        break;
      case "code":
        out = (
          <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[0.9em]">
            {out}
          </code>
        );
        break;
      case "link": {
        const href = mark.attrs?.href;
        if (!isSafeHref(href)) break;
        const cls =
          "font-medium text-primary underline decoration-primary/30 underline-offset-2 hover:decoration-primary";
        out = href.startsWith("/") ? (
          <Link href={href} className={cls}>
            {out}
          </Link>
        ) : (
          <a
            href={href}
            className={cls}
            {...(/^https?:/i.test(href)
              ? { target: "_blank", rel: "noopener noreferrer" }
              : {})}
          >
            {out}
          </a>
        );
        break;
      }
    }
  }
  return <span key={key}>{out}</span>;
}

type Products = readonly ProductCard[];
/** What the parts of a text need to know besides themselves. */
type Page = { products: Products; ids: ReadonlyMap<RichNode, string> };

const children = (node: RichNode, path: string, page: Page) =>
  (node.content ?? []).map((c, i) => render(c, `${path}.${i}`, page));

const lineLook = (node: RichNode) => {
  const align = alignOf(node);
  return align && alignLook[align];
};

const isHead = (cell: RichNode) => cell.type === "tableHeader";

/** Rows with only headings at the top are the table's head. */
function renderTable(node: RichNode, key: string, page: Page) {
  const rows = node.content ?? [];
  const body = rows.findIndex((r) => !r.content?.every(isHead));
  const heads = body === -1 ? rows.length : body;
  const row = (r: RichNode, i: number) => (
    <tr key={i} className={tableLook.row}>
      {(r.content ?? []).map((cell, n) => {
        const Cell = isHead(cell) ? "th" : "td";
        const { colspan, rowspan } = cell.attrs ?? {};
        return (
          <Cell
            // biome-ignore lint/suspicious/noArrayIndexKey: the text never reorders
            key={n}
            scope={isHead(cell) ? (i < heads ? "col" : "row") : undefined}
            colSpan={Number(colspan) > 1 ? Number(colspan) : undefined}
            rowSpan={Number(rowspan) > 1 ? Number(rowspan) : undefined}
            className={cn(
              tableLook.cell,
              isHead(cell) && tableLook.head,
              lineLook(cell),
            )}
          >
            {children(cell, `${key}.${i}.${n}`, page)}
          </Cell>
        );
      })}
    </tr>
  );
  return (
    <div key={key} className={tableLook.frame}>
      <table className={tableLook.table}>
        {heads ? (
          <thead className="border-b">{rows.slice(0, heads).map(row)}</thead>
        ) : null}
        {heads < rows.length ? (
          <tbody>{rows.slice(heads).map((r, i) => row(r, i + heads))}</tbody>
        ) : null}
      </table>
    </div>
  );
}

/** A block from components/content/blocks. Those not filled in yet aren't shown. */
function renderBlock(node: RichNode, key: string, page: Page) {
  switch (node.type) {
    case "section":
      return (
        <div
          key={key}
          className={sectionLook(blockAttrs("section", node.attrs))}
        >
          {children(node, key, page)}
        </div>
      );
    case "columns":
      return (
        <div key={key} className={columnsFrame}>
          <div className={columnsLook(blockAttrs("columns", node.attrs))}>
            {children(node, key, page)}
          </div>
        </div>
      );
    case "column":
      return (
        <div key={key} className={columnLook}>
          {children(node, key, page)}
        </div>
      );
    case "notice": {
      const look = noticeLook(blockAttrs("notice", node.attrs));
      return (
        <div key={key} className={look.box}>
          <p className={look.head}>{look.title}</p>
          <div className={look.text}>{children(node, key, page)}</div>
        </div>
      );
    }
    case "faq": {
      const faqs = (node.content ?? []).flatMap((item, i) => {
        const [question, answer] = item.content ?? [];
        return question && answer && plainText(question)
          ? {
              question: plainText(question),
              answer: (
                <div className="space-y-3">
                  {children(answer, `${key}.${i}`, page)}
                </div>
              ),
            }
          : [];
      });
      return faqs.length ? (
        <div key={key} className={SPACE}>
          <Faqs faqs={faqs} />
        </div>
      ) : null;
    }
    case "table":
      return renderTable(node, key, page);
    case "gallery": {
      const attrs = blockAttrs("gallery", node.attrs);
      return attrs.photos.length ? (
        <div key={key} className={SPACE}>
          <GalleryBlock {...attrs} />
        </div>
      ) : null;
    }
    case "video": {
      const attrs = blockAttrs("video", node.attrs);
      return attrs.id ? (
        <div key={key} className={SPACE}>
          <VideoBlock {...attrs} />
        </div>
      ) : null;
    }
    case "button": {
      const attrs = blockAttrs("button", node.attrs);
      return attrs.href && attrs.label ? (
        <ButtonBlock key={key} {...attrs} />
      ) : null;
    }
    case "product": {
      const { slug } = blockAttrs("product", node.attrs);
      const product = page.products.find((p) => p.slug === slug);
      return product ? (
        <div key={key} className={SPACE}>
          <ProductBlock product={product} />
        </div>
      ) : null;
    }
    case "space":
      return (
        <div
          key={key}
          aria-hidden="true"
          className={spaceLook[blockAttrs("space", node.attrs).size]}
        />
      );
    case "quotation":
      return (
        <div key={key} className={SPACE}>
          <QuotationBlock {...blockAttrs("quotation", node.attrs)} />
        </div>
      );
    default:
      return null;
  }
}

function render(node: RichNode, key: string, page: Page): ReactNode {
  switch (node.type) {
    case "text":
      return node.marks?.length
        ? withMarks(node.text ?? "", node.marks, key)
        : node.text;
    case "paragraph":
      return node.content?.length ? (
        <p key={key} className={lineLook(node)}>
          {children(node, key, page)}
        </p>
      ) : null;
    case "heading": {
      const level =
        node.attrs?.level === 3 ? 3 : node.attrs?.level === 4 ? 4 : 2;
      if (level === 2)
        return (
          <h2
            key={key}
            id={page.ids.get(node)}
            className={cn(
              "scroll-mt-28 pt-4 font-heading text-2xl font-semibold tracking-tight text-foreground",
              lineLook(node),
            )}
          >
            {children(node, key, page)}
          </h2>
        );
      const H = level === 3 ? "h3" : "h4";
      return (
        <H
          key={key}
          className={cn(
            "pt-2 font-heading font-semibold text-foreground",
            level === 3 ? "text-lg" : "text-base",
            lineLook(node),
          )}
        >
          {children(node, key, page)}
        </H>
      );
    }
    case "bulletList":
      return (
        <ul key={key} className="list-disc space-y-2 pl-6 marker:text-primary">
          {children(node, key, page)}
        </ul>
      );
    case "orderedList":
      if (isStepList(node))
        return (
          <ol key={key} className="space-y-0">
            {(node.content ?? []).map((item, i) => (
              <li
                // biome-ignore lint/suspicious/noArrayIndexKey: the text never reorders
                key={i}
                className="group/step relative flex gap-4 pb-5 last:pb-0"
              >
                <span
                  className="absolute top-9 bottom-0 left-[17px] w-px bg-border group-last/step:hidden"
                  aria-hidden="true"
                />
                <span
                  className="grid size-9 shrink-0 place-items-center rounded-full bg-primary font-heading text-sm font-semibold text-primary-foreground tabular-nums"
                  aria-hidden="true"
                >
                  {(typeof node.attrs?.start === "number"
                    ? node.attrs.start
                    : 1) + i}
                </span>
                <div className="min-w-0 pt-1">
                  {children(item, `${key}.${i}`, page)}
                </div>
              </li>
            ))}
          </ol>
        );
      return (
        <ol
          key={key}
          start={
            typeof node.attrs?.start === "number" ? node.attrs.start : undefined
          }
          className="list-decimal space-y-2 pl-6 marker:text-primary"
        >
          {children(node, key, page)}
        </ol>
      );
    case "listItem":
      return (
        <li key={key} className="pl-1 [&>p]:inline">
          {children(node, key, page)}
        </li>
      );
    case "taskList":
      return (
        <ul key={key} className={checkLook.list}>
          {children(node, key, page)}
        </ul>
      );
    case "taskItem":
      return (
        <li key={key}>
          {/* Readers can tick them while they work; nothing is kept */}
          <label className={checkLook.item}>
            <input
              type="checkbox"
              defaultChecked={node.attrs?.checked === true}
              className={checkLook.box}
            />
            <span className="min-w-0 flex-1">
              {(node.content ?? []).map((line, i) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: the text never reorders
                <span key={i} className={cn("block", lineLook(line))}>
                  {children(line, `${key}.${i}`, page)}
                </span>
              ))}
            </span>
          </label>
        </li>
      );
    case "blockquote":
      return (
        <blockquote
          key={key}
          className="border-l-4 border-primary bg-primary/5 py-3 pr-4 pl-5 font-heading text-lg font-medium text-foreground italic [&>p+p]:mt-3"
        >
          {children(node, key, page)}
        </blockquote>
      );
    case "codeBlock":
      return (
        <pre
          key={key}
          className="overflow-x-auto rounded-xl bg-zinc-950 p-4 font-mono text-sm leading-relaxed text-zinc-100"
        >
          <code>{(node.content ?? []).map((c) => c.text ?? "").join("")}</code>
        </pre>
      );
    case "horizontalRule":
      return <hr key={key} className="my-8 border-border" />;
    case "hardBreak":
      return <br key={key} />;
    case "image": {
      const src = String(node.attrs?.src ?? "");
      const alt = String(node.attrs?.alt ?? "");
      const caption = String(node.attrs?.title ?? "");
      const size = PHOTO_SIZES.find((x) => x === node.attrs?.size) ?? "full";
      return (
        <figure key={key} className={cn(SPACE, PHOTO_WIDTH[size])}>
          {/* biome-ignore lint/performance/noImgElement: sized by Cloudinary (srcSet), not Vercel's optimiser */}
          <img
            src={photoUrl(src, 1200)}
            srcSet={
              isCloudinaryUrl(src)
                ? WIDTHS.map((w) => `${photoUrl(src, w)} ${w}w`).join(", ")
                : undefined
            }
            sizes={
              size === "full" ? "(min-width: 1024px) 768px, 100vw" : "448px"
            }
            alt={alt}
            loading="lazy"
            decoding="async"
            className="h-auto w-full rounded-xl border bg-muted/30"
          />
          {caption ? (
            <figcaption className="mt-2 text-center text-sm text-muted-foreground">
              {caption}
            </figcaption>
          ) : null}
        </figure>
      );
    }
    default:
      return renderBlock(node, key, page);
  }
}

export function RichText({
  doc,
  products = [],
  compact = false,
}: {
  doc: RichDoc;
  /** Those shown in it (shownProducts), as they are now. */
  products?: Products;
  /** Smaller text, for answers and other short pieces. */
  compact?: boolean;
}) {
  const page = { products, ids: headingIds(doc) };
  return (
    <div
      className={cn(
        "text-pretty",
        compact
          ? "space-y-3 leading-relaxed text-muted-foreground"
          : "@container space-y-5 text-[17px] text-foreground/85",
      )}
    >
      {doc.content.map((n, i) => render(n, String(i), page))}
    </div>
  );
}
