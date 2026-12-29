// src/components/admin/website/content-tools.tsx
// The top of the page of an article, a solution area, a slide…: whether it's on the website,
// and the buttons to see it there and (admins only) delete it.
"use client";

import { ExternalLink } from "lucide-react";
import { type ReactNode, useState } from "react";
import { ActionMenu } from "@/components/admin/shared/action-menu";
import { DeleteDialog } from "@/components/admin/shared/delete-record";
import { StatusBadge } from "@/components/admin/shared/page/badges";
import { btn } from "@/components/admin/shared/styles";
import { type PageWords, siteWords } from "./page-words";

export const ContentTitle = ({
  published,
  words = siteWords,
  children,
}: {
  published: boolean;
  words?: PageWords;
  children: ReactNode;
}) => (
  <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
    <span className="min-w-0 break-words">{children}</span>
    <StatusBadge
      status={published ? "ACTIVE" : "DRAFT"}
      label={published ? words.on : words.off}
    />
  </span>
);

export function ContentTools({
  noun,
  site,
  onDelete,
  words = siteWords,
  children,
}: {
  /** "article" */
  noun: string;
  /** Its address, while it's on the website. */
  site?: string;
  /** For admins. Goes back to the list, or tells why it couldn't. */
  onDelete?: () => Promise<{ error?: string } | undefined>;
  words?: PageWords;
  /** What deleting it does. */
  children?: ReactNode;
}) {
  const [deleting, setDeleting] = useState(false);
  return (
    <>
      {site ? (
        <a href={site} target="_blank" rel="noopener" className={btn}>
          {words.see}
          <ExternalLink className="size-3.5 opacity-70" aria-hidden="true" />
        </a>
      ) : null}
      {onDelete ? (
        <ActionMenu
          label="More"
          plus={false}
          className={btn}
          items={[
            {
              label: `Delete ${noun}`,
              danger: true,
              onSelect: () => setDeleting(true),
            },
          ]}
        />
      ) : null}
      {deleting && onDelete ? (
        <DeleteDialog
          title={`Delete ${noun}`}
          onClose={() => setDeleting(false)}
          onDelete={onDelete}
        >
          <div className="space-y-3 text-sm">
            {children}
            {site ? (
              <p className="text-muted-foreground">
                {words.only} Use “{words.hide}” beside the form instead. You can
                put it back any time.
              </p>
            ) : null}
          </div>
        </DeleteDialog>
      ) : null}
    </>
  );
}
