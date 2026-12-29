// src/components/admin/website/topic-list.tsx
// The blog's categories and tags: how many articles each has, and renaming, merging or
// removing one. New ones are typed on the article itself.
"use client";

import { ExternalLink, Pencil } from "lucide-react";
import { useId, useState } from "react";
import { DeleteDialog } from "@/components/admin/shared/delete-record";
import { Dialog, DialogButtons } from "@/components/admin/shared/dialog";
import { SelectField, TextField } from "@/components/admin/shared/forms/fields";
import {
  FigureLink,
  FigureRow,
  SplitCard,
} from "@/components/admin/shared/lists/figure-cards";
import { FilterMenu } from "@/components/admin/shared/lists/filter-menu";
import {
  LineGap,
  LineGroup,
  LineStep,
  ListLine,
  lineAction,
} from "@/components/admin/shared/lists/list-line";
import {
  EmptyState,
  ListCard,
  ListToolbar,
} from "@/components/admin/shared/lists/list-page";
import {
  FigureButton,
  LineMenu,
  ListSearch,
  ListTab,
  Notice,
} from "@/components/admin/shared/lists/list-tools";
import { useRun } from "@/components/admin/shared/use-run";
import { removeTag, renameTopic } from "@/lib/admin/website/topic-actions";
import type { TopicRow } from "@/lib/admin/website/topics";
import { plural } from "@/lib/catalog/format";
import {
  ENOUGH_ARTICLES,
  knownSpelling,
  TOPIC_KINDS,
  TOPIC_MAX,
  type TopicKind,
  topicPath,
} from "@/lib/content/topics";

const kinds: Record<TopicKind, { one: string; many: string; tab: string }> = {
  category: { one: "category", many: "categories", tab: "Categories" },
  tag: { one: "tag", many: "tags", tab: "Tags" },
};
const articlesOf = (t: TopicRow) =>
  `/admin/posts?${t.kind}=${encodeURIComponent(t.name)}`;

const byName = (a: TopicRow, b: TopicRow) => a.name.localeCompare(b.name);
const sorts = {
  used: {
    label: "Most used",
    by: (a: TopicRow, b: TopicRow) => b.articles - a.articles || byName(a, b),
  },
  name: { label: "A to Z", by: byName },
};

const isShown = (t: TopicRow) => t.live >= ENOUGH_ARTICLES;
/** What the white cards narrow the list to. */
const narrows = {
  once: (t: TopicRow) => t.articles === 1,
  draft: (t: TopicRow) => !t.live,
};
const stateOf = (t: TopicRow) =>
  isShown(t)
    ? ({ label: "Shown to Google", tone: "green" } as const)
    : t.live
      ? ({ label: "Few articles", tone: "gray" } as const)
      : ({ label: "Only on drafts", tone: "amber" } as const);

type Open = { type: "rename" | "merge" | "remove"; row: TopicRow };

export function TopicList({
  rows,
  canDelete,
}: {
  rows: TopicRow[];
  canDelete: boolean;
}) {
  const [kind, setKind] = useState<TopicKind>("category");
  const [narrow, setNarrow] = useState<keyof typeof narrows>();
  const [sort, setSort] = useState<keyof typeof sorts>("used");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<Open>();
  const [notice, setNotice] = useState("");

  const of = (k: TopicKind) => rows.filter((t) => t.kind === k);
  const { one, many } = kinds[kind];
  const all = of(kind);
  const term = q.trim().toLowerCase();
  const list = all
    .filter((t) => !narrow || narrows[narrow](t))
    .filter((t) => t.name.toLowerCase().includes(term))
    .sort(sorts[sort].by);
  const live = all.filter((t) => t.live);
  const shown = live.filter(isShown).length;
  const best = all.toSorted(sorts.used.by).at(0);
  const pick = (n: keyof typeof narrows) =>
    setNarrow(narrow === n ? undefined : n);
  const done = (text: string) => {
    setOpen(undefined);
    setNotice(text);
  };

  return (
    <>
      {notice ? <Notice text={notice} onClose={() => setNotice("")} /> : null}
      <FigureRow>
        <SplitCard
          label="On the website"
          count={live.length}
          what={live.length === 1 ? one : many}
          parts={[
            { n: shown, text: "shown to Google", colour: "bg-[#f47230]" },
            {
              n: live.length - shown,
              text: `with fewer than ${ENOUGH_ARTICLES} articles`,
              colour: "bg-white/55",
            },
          ]}
        />
        <FigureLink
          href={best ? articlesOf(best) : "/admin/posts/new"}
          label="Used most"
          value={best?.name ?? "None yet"}
          empty={!best}
        >
          {best ? `On ${plural(best.articles, "article")}` : "Write an article"}
        </FigureLink>
        <FigureButton
          label="On one article only"
          n={all.filter(narrows.once).length}
          note="Merge those that mean the same"
          none="All are on more"
          pressed={narrow === "once"}
          onClick={() => pick("once")}
        />
        <FigureButton
          label="Only on drafts"
          n={all.length - live.length}
          note="Their page comes with the article"
          none="All are on the website"
          pressed={narrow === "draft"}
          onClick={() => pick("draft")}
        />
      </FigureRow>

      <ListCard>
        <ListToolbar>
          <fieldset
            aria-label="Show"
            className="flex max-w-full gap-1 overflow-x-auto [scrollbar-width:none]"
          >
            {TOPIC_KINDS.map((k) => (
              <ListTab
                key={k}
                label={kinds[k].tab}
                count={of(k).length}
                pressed={kind === k}
                onClick={() => {
                  setKind(k);
                  setNarrow(undefined);
                }}
              />
            ))}
          </fieldset>
          <div className="flex grow flex-wrap items-center justify-end gap-2">
            <ListSearch value={q} onChange={setQ} label={`Search ${many}`} />
            <FilterMenu
              label={sorts.used.label}
              options={Object.entries(sorts).map(([key, s]) => ({
                label: s.label,
                current: key === sort,
                onSelect: () => setSort(key as keyof typeof sorts),
              }))}
            />
          </div>
        </ListToolbar>
        {list.length ? (
          <div className="@container border-t border-border/60">
            <LineGroup title={sorts[sort].label} count={list.length}>
              {list.map((t) => (
                <TopicLine
                  key={t.name}
                  t={t}
                  alone={all.length < 2}
                  canDelete={canDelete}
                  onOpen={(type) => setOpen({ type, row: t })}
                />
              ))}
            </LineGroup>
          </div>
        ) : (
          <EmptyState
            title={all.length ? `No ${many} match` : `No ${many} yet`}
            text={
              all.length
                ? "Try another search."
                : `Type a ${one} on an article and it appears here.`
            }
          />
        )}
      </ListCard>

      {open?.type === "remove" ? (
        <DeleteDialog
          title="Remove tag"
          onClose={() => setOpen(undefined)}
          onDelete={async () => {
            const result = await removeTag(open.row.name);
            if (result.error) return result;
            done(`Removed the tag ${open.row.name}.`);
          }}
        >
          <p className="text-sm">
            This takes <strong>{open.row.name}</strong> off{" "}
            {plural(open.row.articles, "article")}. The articles stay as they
            are, and the tag&apos;s page goes.
          </p>
        </DeleteDialog>
      ) : open ? (
        <NameDialog
          key={open.type}
          merge={open.type === "merge"}
          row={open.row}
          others={all.filter((t) => t.name !== open.row.name).sort(byName)}
          onClose={() => setOpen(undefined)}
          onSaved={done}
        />
      ) : null}
    </>
  );
}

function TopicLine({
  t,
  alone,
  canDelete,
  onOpen,
}: {
  t: TopicRow;
  /** There's no other one to merge it into. */
  alone: boolean;
  canDelete: boolean;
  onOpen: (type: Open["type"]) => void;
}) {
  const path = topicPath(t.kind, t.name);
  const state = stateOf(t);
  return (
    <ListLine
      href={articlesOf(t)}
      title={t.name}
      label={state.label}
      tone={state.tone}
      detail={path ?? "No page: the name has no English letters"}
      about={
        t.articles > 1 ? `${t.newest}, and ${t.articles - 1} more` : t.newest
      }
      amount={plural(t.articles, "article")}
      when={
        t.live && t.live < t.articles ? `${t.live} on the website` : undefined
      }
    >
      <LineStep href={articlesOf(t)} label="See articles" title={t.name} />
      <button
        type="button"
        onClick={() => onOpen("rename")}
        className={lineAction}
        title="Rename"
        aria-label={`Rename ${t.name}`}
      >
        <Pencil className="size-4" aria-hidden="true" />
      </button>
      {path && t.live ? (
        <a
          href={path}
          target="_blank"
          rel="noopener"
          className={lineAction}
          title="See it on the website"
          aria-label={`See ${t.name} on the website`}
        >
          <ExternalLink className="size-4" aria-hidden="true" />
        </a>
      ) : (
        <LineGap />
      )}
      <LineMenu
        name={t.name}
        items={[
          { label: "Rename…", onSelect: () => onOpen("rename") },
          ...(alone
            ? []
            : [
                {
                  label: "Merge into another…",
                  onSelect: () => onOpen("merge"),
                },
              ]),
          ...(canDelete && t.kind === "tag"
            ? [
                {
                  label: "Remove…",
                  onSelect: () => onOpen("remove"),
                  danger: true,
                },
              ]
            : []),
        ]}
      />
    </ListLine>
  );
}

/** Another name, or one that's in use already: then the two become one. */
function NameDialog({
  row,
  merge,
  others,
  onClose,
  onSaved,
}: {
  row: TopicRow;
  /** Choose from those in use instead of typing. */
  merge: boolean;
  others: TopicRow[];
  onClose: () => void;
  onSaved: (text: string) => void;
}) {
  const id = useId();
  const { one } = kinds[row.kind];
  const [name, setName] = useState(merge ? "" : row.name);
  const { run, pending, error } = useRun();

  const tidy = name.trim().replace(/\s+/g, " ");
  const found = knownSpelling(
    tidy,
    others.map((o) => o.name),
  );
  const same = others.find((o) => o.name === found);
  const from = topicPath(row.kind, row.name);
  const to = topicPath(row.kind, tidy);
  const what = same
    ? `${plural(row.articles, "article")} from here and ${plural(same.articles, "article")} there come together as ${same.name}.`
    : row.live && from && to && from !== to
      ? `Its page moves to ${to}. Links to the old address stop working.`
      : `Changes it on ${plural(row.articles, "article")}.`;

  return (
    <Dialog
      title={merge ? `Merge ${row.name}` : `Rename ${one}`}
      onClose={onClose}
    >
      <form
        noValidate
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          run(
            () => renameTopic(row.kind, row.name, name),
            () =>
              onSaved(
                same
                  ? `${row.name} is now part of ${same.name}.`
                  : `Renamed ${row.name} to ${tidy}.`,
              ),
          );
        }}
      >
        {merge ? (
          <SelectField
            id={id}
            label="Into"
            hint={same ? what : "Its articles move to the one you choose."}
            value={name}
            onText={setName}
          >
            <option value="">Choose a {one}</option>
            {others.map((o) => (
              <option key={o.name} value={o.name}>
                {o.name} ({o.articles})
              </option>
            ))}
          </SelectField>
        ) : (
          <TextField
            id={id}
            label="Name"
            hint={tidy === row.name ? undefined : what}
            value={name}
            onText={setName}
            maxLength={TOPIC_MAX[row.kind]}
            autoComplete="off"
          />
        )}
        <DialogButtons
          onClose={onClose}
          pending={pending}
          disabled={pending || !tidy || tidy === row.name}
          error={error}
        >
          {same || merge ? "Merge" : "Rename"}
        </DialogButtons>
      </form>
    </Dialog>
  );
}
