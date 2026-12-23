// src/components/content/rich-text.tsx
// Shows rich text written in the back-office editor. Server component: visitors get plain
// HTML, none of the editor's code. Only what sanitizeDoc() allows is ever stored.
import Link from "next/link";
import type { ReactNode } from "react";
import { toSlug } from "@/config/site";
import {
  isSafeHref,
  type RichDoc,
  type RichMark,
  type RichNode,
} from "@/lib/content/rich-text";
import { cloudinaryLoader, isCloudinaryUrl } from "@/lib/images/cloudinary-url";
import { cn } from "@/lib/utils";

const WIDTHS = [480, 768, 1200, 1600];

function withMarks(text: string, marks: RichMark[] | undefined, key: string) {
  let out: ReactNode = text;
  for (const mark of marks ?? []) {
    switch (mark.type) {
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

function children(node: RichNode, path: string) {
  return (node.content ?? []).map((c, i) => render(c, `${path}.${i}`));
}

/** A numbered list whose items all start in bold ("**Testing.** …") is shown as steps. */
const isStepList = (node: RichNode) =>
  (node.content ?? []).length > 1 &&
  (node.content ?? []).every((item) =>
    item.content?.[0]?.content?.[0]?.marks?.some((m) => m.type === "bold"),
  );

function render(node: RichNode, key: string): ReactNode {
  switch (node.type) {
    case "text":
      return node.marks?.length
        ? withMarks(node.text ?? "", node.marks, key)
        : node.text;
    case "paragraph":
      return node.content?.length ? (
        <p key={key}>{children(node, key)}</p>
      ) : null;
    case "heading": {
      const level =
        node.attrs?.level === 3 ? 3 : node.attrs?.level === 4 ? 4 : 2;
      const text = (node.content ?? []).map((c) => c.text ?? "").join("");
      if (level === 2)
        return (
          <h2
            key={key}
            id={toSlug(text) || undefined}
            className="scroll-mt-28 pt-4 font-heading text-2xl font-semibold tracking-tight text-foreground"
          >
            {children(node, key)}
          </h2>
        );
      const H = level === 3 ? "h3" : "h4";
      return (
        <H
          key={key}
          className={cn(
            "pt-2 font-heading font-semibold text-foreground",
            level === 3 ? "text-lg" : "text-base",
          )}
        >
          {children(node, key)}
        </H>
      );
    }
    case "bulletList":
      return (
        <ul key={key} className="list-disc space-y-2 pl-6 marker:text-primary">
          {children(node, key)}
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
                  {children(item, `${key}.${i}`)}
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
          {children(node, key)}
        </ol>
      );
    case "listItem":
      return (
        <li key={key} className="pl-1 [&>p]:inline">
          {children(node, key)}
        </li>
      );
    case "blockquote":
      return (
        <blockquote
          key={key}
          className="border-l-4 border-primary bg-primary/5 py-3 pr-4 pl-5 font-heading text-lg font-medium text-foreground italic [&>p+p]:mt-3"
        >
          {children(node, key)}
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
      return (
        <figure key={key} className="my-8">
          {/* biome-ignore lint/performance/noImgElement: sized by Cloudinary (srcSet), not Vercel's optimiser */}
          <img
            src={
              isCloudinaryUrl(src)
                ? cloudinaryLoader({ src, width: 1200, quality: undefined })
                : src
            }
            srcSet={
              isCloudinaryUrl(src)
                ? WIDTHS.map(
                    (w) =>
                      `${cloudinaryLoader({ src, width: w, quality: undefined })} ${w}w`,
                  ).join(", ")
                : undefined
            }
            sizes="(min-width: 1024px) 768px, 100vw"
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
      return null;
  }
}

export function RichText({
  doc,
  compact = false,
}: {
  doc: RichDoc;
  /** Smaller text, for answers and other short pieces. */
  compact?: boolean;
}) {
  return (
    <div
      className={cn(
        "leading-relaxed text-pretty",
        compact
          ? "space-y-3 text-muted-foreground"
          : "space-y-5 text-[17px] text-foreground/85",
      )}
    >
      {doc.content.map((n, i) => render(n, String(i)))}
    </div>
  );
}
