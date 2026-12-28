// src/components/admin/content-list.tsx
// The list page body shared by solution areas, core services and industries: deleted
// notice, Published/Draft tabs, search, and a table in website order with up/down arrows.
import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { MoveButton } from "@/components/admin/move-button";
import {
  EmptyState,
  ListCard,
  ListToolbar,
  Pill,
  SearchBox,
  StatusTabs,
  TableFrame,
} from "@/components/admin/ui";
import {
  moveContent,
  type OrderedKind,
} from "@/lib/admin/content-order-actions";
import { formatDateTime } from "@/lib/admin/format";
import { POST_STATUSES, postStatusName } from "@/lib/admin/posts";
import type { ContentStatus } from "../../../generated/prisma/client";
import { successNotice } from "./styles";

export type ContentListRow = {
  id: string;
  name: string;
  icon: LucideIcon;
  status: ContentStatus;
  /** Second line, e.g. "8 services · /solutions/cable-testing". */
  meta: string;
  updatedAt: Date;
};

export function ContentList({
  kind,
  noun,
  rows,
  counts,
  status,
  q,
  deleted,
  searchPlaceholder,
}: {
  kind: OrderedKind;
  /** Singular, lower case, e.g. "solution area". */
  noun: string;
  rows: ContentListRow[];
  counts: Partial<Record<ContentStatus, number>>;
  status?: ContentStatus;
  q?: string;
  deleted?: boolean;
  searchPlaceholder: string;
}) {
  const base = `/admin/${kind}`;
  // Reordering only makes sense on the full, unfiltered list
  const canMove = !status && !q;
  const Noun = noun.charAt(0).toUpperCase() + noun.slice(1);

  return (
    <>
      {deleted ? <p className={successNotice}>{Noun} deleted.</p> : null}
      <ListCard>
        <ListToolbar>
          <StatusTabs
            base={base}
            statuses={POST_STATUSES}
            names={postStatusName}
            counts={counts}
            current={status}
            q={q}
          />
          <SearchBox
            action={base}
            q={q}
            status={status}
            placeholder={searchPlaceholder}
          />
        </ListToolbar>
        {rows.length === 0 ? (
          <EmptyState
            title={
              q
                ? `Nothing matches “${q}”`
                : `No ${noun.endsWith("y") ? `${noun.slice(0, -1)}ies` : `${noun}s`} yet`
            }
            text={q ? undefined : `Add the first one with New ${noun}.`}
          />
        ) : (
          <TableFrame>
            <thead>
              <tr>
                {canMove ? (
                  <th scope="col" className="w-20">
                    <span className="sr-only">Order on the website</span>
                  </th>
                ) : null}
                <th scope="col">{Noun}</th>
                <th scope="col">Status</th>
                <th scope="col" className="text-right">
                  Last saved
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => {
                const Icon = r.icon;
                return (
                  <tr key={r.id} className="relative">
                    {canMove ? (
                      <td>
                        <span className="relative z-10 flex gap-1">
                          <form
                            action={moveContent.bind(null, kind, r.id, "up")}
                          >
                            <MoveButton
                              direction="up"
                              label={`Move ${r.name} up`}
                              disabled={i === 0}
                            />
                          </form>
                          <form
                            action={moveContent.bind(null, kind, r.id, "down")}
                          >
                            <MoveButton
                              direction="down"
                              label={`Move ${r.name} down`}
                              disabled={i === rows.length - 1}
                            />
                          </form>
                        </span>
                      </td>
                    ) : null}
                    <td>
                      <span className="flex items-center gap-3">
                        <Icon
                          className="size-4.5 shrink-0 text-muted-foreground"
                          aria-hidden="true"
                        />
                        <span>
                          <Link
                            href={`${base}/${r.id}`}
                            className="font-medium after:absolute after:inset-0 hover:text-primary"
                          >
                            {r.name}
                          </Link>
                          <span className="block text-xs text-muted-foreground">
                            {r.meta}
                          </span>
                        </span>
                      </span>
                    </td>
                    <td>
                      <Pill tone={r.status === "PUBLISHED" ? "green" : "amber"}>
                        {postStatusName[r.status]}
                      </Pill>
                    </td>
                    <td className="text-right whitespace-nowrap tabular-nums text-muted-foreground">
                      {formatDateTime(r.updatedAt)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </TableFrame>
        )}
      </ListCard>
    </>
  );
}
