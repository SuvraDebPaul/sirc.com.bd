// src/components/admin/catalogue/brand-list.tsx
// The Brands page: how many there are and what's missing, then every brand with its
// products. Adding, editing and deleting open over the list.
"use client";

import { ExternalLink, Pencil, Plus } from "lucide-react";
import { useState } from "react";
import {
  Figure,
  FigureLink,
  FigureRow,
  figureCard,
  SplitCard,
} from "@/components/admin/shared/lists/figure-cards";
import { FilterMenu } from "@/components/admin/shared/lists/filter-menu";
import {
  LineGap,
  LineGroup,
  LineStep,
  ListLine,
  lineAction,
  NameTile,
} from "@/components/admin/shared/lists/list-line";
import {
  EmptyState,
  ListCard,
  ListToolbar,
} from "@/components/admin/shared/lists/list-page";
import {
  LineMenu,
  ListSearch,
  ListTab,
  Notice,
} from "@/components/admin/shared/lists/list-tools";
import { primary } from "@/components/admin/shared/styles";
import { Thumb } from "@/components/admin/shared/thumb";
import type { BrandRow } from "@/lib/admin/catalogue/taxonomy";
import { showOnWebsite } from "@/lib/admin/catalogue/taxonomy-actions";
import { plural } from "@/lib/catalog/format";
import { cn } from "@/lib/utils";
import { BrandDialog, DeleteDialog } from "./taxonomy-forms";

const num = (n: number) => n.toLocaleString("en-US");
const productsOf = (id: string) => `/admin/products?brand=${id}`;

const shows = {
  all: { label: "All", is: () => true },
  on: { label: "On the website", is: (b: BrandRow) => b.isActive },
  hidden: { label: "Hidden", is: (b: BrandRow) => !b.isActive },
  empty: { label: "Without products", is: (b: BrandRow) => !b.products },
};
type Show = keyof typeof shows;

const byName = (a: BrandRow, b: BrandRow) => a.name.localeCompare(b.name);
const sorts = {
  name: { label: "A to Z", by: byName },
  products: {
    label: "Most products",
    by: (a: BrandRow, b: BrandRow) => b.products - a.products || byName(a, b),
  },
  quoted: {
    label: "Quoted most",
    by: (a: BrandRow, b: BrandRow) =>
      b.quoted - a.quoted || b.invoiced - a.invoiced || byName(a, b),
  },
};

type Open =
  | { type: "new" }
  | { type: "edit" | "delete"; row: BrandRow }
  | undefined;

export function BrandList({
  rows,
  unbranded,
  canDelete,
}: {
  rows: BrandRow[];
  /** Products without a brand. */
  unbranded: number;
  canDelete: boolean;
}) {
  const [open, setOpen] = useState<Open>();
  const [notice, setNotice] = useState("");
  const [q, setQ] = useState("");
  const [show, setShow] = useState<Show>("all");
  const [sort, setSort] = useState<keyof typeof sorts>("name");

  const term = q.trim().toLowerCase();
  const list = rows
    .filter(shows[show].is)
    .filter((b) => b.name.toLowerCase().includes(term) || b.slug.includes(term))
    .sort(sorts[sort].by);
  const count = (s: Show) => rows.filter(shows[s].is).length;
  const on = rows.filter((b) => b.isActive);
  const hidden = rows.length - on.length;
  const quoted = on.filter((b) => b.quoted).length;
  const best = rows.toSorted(sorts.quoted.by).at(0);
  const empty = count("empty");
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
          count={on.length}
          what={[
            on.length === 1 ? "brand" : "brands",
            hidden && `${num(hidden)} hidden`,
          ]
            .filter(Boolean)
            .join(", ")}
          parts={[
            { n: quoted, text: "quoted so far", colour: "bg-[#f47230]" },
            {
              n: on.length - quoted,
              text: "not quoted yet",
              colour: "bg-white/55",
            },
          ]}
        />
        <FigureLink
          href={best?.quoted ? productsOf(best.id) : "/admin/quotations/new"}
          label="Quoted most"
          value={best?.quoted ? best.name : "None yet"}
          empty={!best?.quoted}
        >
          {best?.quoted
            ? `On ${plural(best.quoted, "quotation")}`
            : "Make a quotation"}
        </FigureLink>
        <FigureLink
          href="/admin/products?need=brand"
          label="Products without a brand"
          value={num(unbranded)}
          empty={!unbranded}
        >
          {unbranded ? "Choose it on each product" : "All have one"}
        </FigureLink>
        <button
          type="button"
          aria-pressed={show === "empty"}
          disabled={!empty}
          onClick={() => setShow(show === "empty" ? "all" : "empty")}
          className={figureCard(show === "empty")}
        >
          <Figure
            label="Brands without products"
            value={num(empty)}
            empty={!empty}
          >
            {empty ? "Their page on the website is empty" : "All have some"}
          </Figure>
        </button>
      </FigureRow>

      <ListCard>
        <ListToolbar>
          <fieldset
            aria-label="Show"
            className="flex max-w-full gap-1 overflow-x-auto [scrollbar-width:none]"
          >
            {(["all", "on", "hidden"] as const).map((s) => (
              <ListTab
                key={s}
                label={shows[s].label}
                count={count(s)}
                pressed={show === s}
                onClick={() => setShow(s)}
              />
            ))}
          </fieldset>
          <div className="flex grow flex-wrap items-center justify-end gap-2">
            <ListSearch value={q} onChange={setQ} label="Search brands" />
            <FilterMenu
              label={sorts.name.label}
              options={Object.entries(sorts).map(([key, s]) => ({
                label: s.label,
                current: key === sort,
                onSelect: () => setSort(key as keyof typeof sorts),
              }))}
            />
            <button
              type="button"
              onClick={() => setOpen({ type: "new" })}
              className={cn(primary, "shrink-0")}
            >
              <Plus className="size-4" aria-hidden="true" />
              Add brand
            </button>
          </div>
        </ListToolbar>
        {list.length ? (
          <div className="@container border-t border-border/60">
            <LineGroup
              title={show === "all" ? sorts[sort].label : shows[show].label}
              count={list.length}
            >
              {list.map((b) => (
                <BrandLine
                  key={b.id}
                  b={b}
                  onEdit={() => setOpen({ type: "edit", row: b })}
                  onDelete={
                    canDelete
                      ? () => setOpen({ type: "delete", row: b })
                      : undefined
                  }
                />
              ))}
            </LineGroup>
          </div>
        ) : (
          <EmptyState
            title={rows.length ? "No brands match" : "No brands yet"}
            text={
              rows.length
                ? "Try another search or tab."
                : "Add the first brand you sell."
            }
          />
        )}
      </ListCard>

      {open?.type === "new" ? (
        <BrandDialog
          onClose={() => setOpen(undefined)}
          onSaved={(b) => done(`Added ${b.name}.`)}
        />
      ) : open?.type === "edit" ? (
        <BrandDialog
          brand={open.row}
          onClose={() => setOpen(undefined)}
          onSaved={(b) => done(`Saved ${b.name}.`)}
        />
      ) : open?.type === "delete" ? (
        <DeleteDialog
          kind="brand"
          item={open.row}
          products={open.row.products}
          stocked={open.row.stocked}
          slides={open.row.slides}
          onClose={() => setOpen(undefined)}
          onDeleted={done}
        />
      ) : null}
    </>
  );
}

function BrandLine({
  b,
  onEdit,
  onDelete,
}: {
  b: BrandRow;
  onEdit: () => void;
  onDelete?: () => void;
}) {
  return (
    <ListLine
      href={productsOf(b.id)}
      title={b.name}
      tile={
        b.logoUrl ? (
          <span className="grid h-10 w-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-white p-1 ring-1 ring-border/70">
            <Thumb src={b.logoUrl} width={112} />
          </span>
        ) : (
          <NameTile name={b.name} />
        )
      }
      label={b.isActive ? "On the website" : "Hidden"}
      tone={b.isActive ? "green" : "gray"}
      detail={`/brand/${b.slug}`}
      about={
        b.quoted || b.invoiced
          ? [
              b.quoted && `on ${plural(b.quoted, "quotation")}`,
              b.invoiced && `${plural(b.invoiced, "invoice")}`,
            ]
              .filter(Boolean)
              .join(" and ")
              .replace(/^./, (c) => c.toUpperCase())
          : null
      }
      amount={plural(b.products, "product")}
      when={b.live < b.products ? `${num(b.live)} on the website` : null}
    >
      {b.products ? (
        <LineStep href={productsOf(b.id)} label="See products" title={b.name} />
      ) : (
        <LineStep
          href="/admin/products/new"
          label="Add a product"
          title={b.name}
        />
      )}
      <button
        type="button"
        onClick={onEdit}
        className={lineAction}
        title="Edit"
        aria-label={`Edit ${b.name}`}
      >
        <Pencil className="size-4" aria-hidden="true" />
      </button>
      {b.isActive ? (
        <a
          href={`/brand/${b.slug}`}
          target="_blank"
          rel="noopener"
          className={lineAction}
          title="See it on the website"
          aria-label={`See ${b.name} on the website`}
        >
          <ExternalLink className="size-4" aria-hidden="true" />
        </a>
      ) : (
        <LineGap />
      )}
      <LineMenu
        name={b.name}
        items={[
          {
            label: b.isActive ? "Hide from the website" : "Show on the website",
            save: () => showOnWebsite("brand", b.id, !b.isActive),
          },
          ...(onDelete
            ? [{ label: "Delete…", onSelect: onDelete, danger: true }]
            : []),
        ]}
      />
    </ListLine>
  );
}
