// src/components/admin/website/edit-content.tsx
// The page an article, solution, service, industry, activity or album is changed on: its
// title with the state, the tools on the right, and the form.
import type { ReactNode } from "react";
import { PageHeader } from "@/components/admin/shared/page/page-header";
import { successNotice } from "@/components/admin/shared/styles";
import { formatDateTime } from "@/lib/admin/shared/format";
import { ContentTitle, ContentTools } from "./content-tools";

export const EditContent = ({
  list,
  noun,
  item,
  site,
  created,
  live,
  onDelete,
  warning,
  children,
}: {
  /** The list it's in. */
  list: { href: string; label: string };
  /** "solution area" */
  noun: string;
  item: { name: string; status: "DRAFT" | "PUBLISHED"; updatedAt: Date };
  /** Its page on the website. */
  site: string;
  /** Just made: say where it is now. */
  created: boolean;
  /** "It's on the blog now." */
  live: string;
  /** Left out for staff, who can't delete. */
  onDelete?: () => Promise<{ error?: string }>;
  /** What goes with it when it's deleted. */
  warning: ReactNode;
  /** The form, keyed by id: remounting after each save would drop what it says. */
  children: ReactNode;
}) => {
  const published = item.status === "PUBLISHED";
  return (
    <div className="mx-auto max-w-[88rem]">
      <PageHeader
        back={list}
        title={<ContentTitle published={published}>{item.name}</ContentTitle>}
        description={`Last saved ${formatDateTime(item.updatedAt)}`}
        actions={
          <ContentTools
            noun={noun}
            site={published ? site : undefined}
            onDelete={onDelete}
          >
            <p>
              This permanently deletes <strong>{item.name}</strong> and{" "}
              {warning}
            </p>
          </ContentTools>
        }
      />
      {created ? (
        <p className={successNotice}>
          {published
            ? `Published. ${live}`
            : "Saved as a draft. Publish it when it's ready."}
        </p>
      ) : null}
      {children}
    </div>
  );
};
