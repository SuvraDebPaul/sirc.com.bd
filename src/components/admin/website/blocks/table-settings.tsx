// src/components/admin/website/blocks/table-settings.tsx
// Rows, columns and headings of a table; they go by the cell the cursor is in.
"use client";

import type { EditorState } from "@tiptap/pm/state";
import { CellSelection, isInTable, selectedRect } from "@tiptap/pm/tables";
import { useEditorState } from "@tiptap/react";
import { AlignCenter, AlignLeft, AlignRight } from "lucide-react";
import type { ReactNode } from "react";
import type { Editor } from "@/components/admin/shared/forms/rich-text-tools";
import { btn } from "@/components/admin/shared/styles";
import { cn } from "@/lib/utils";

const ALIGN = [
  { value: null, label: "Left", icon: AlignLeft },
  { value: "center", label: "Middle", icon: AlignCenter },
  { value: "right", label: "Right", icon: AlignRight },
];

/** Where the cursor is in a table, and what the table has. */
function tableAt(state: EditorState) {
  if (!isInTable(state)) return null;
  const { map, table, top, left } = selectedRect(state);
  const cellAt = (row: number, column: number) =>
    table.nodeAt(map.map[row * map.width + column]);
  const heads = (cells: ReturnType<typeof cellAt>[]) =>
    cells.every((c) => c?.type.name === "tableHeader");
  const to = (n: number) => Array.from({ length: n }, (_, i) => i);
  return {
    row: top,
    column: left,
    rows: map.height,
    columns: map.width,
    rowHeads: heads(to(map.width).map((i) => cellAt(0, i))),
    // The corner belongs to both
    columnHeads:
      map.height > 1 &&
      heads(
        to(map.height)
          .slice(1)
          .map((i) => cellAt(i, 0)),
      ),
    align: (cellAt(top, left)?.attrs.align as string | null) ?? null,
  };
}

function alignColumn(editor: Editor, value: string | null) {
  const { state, view } = editor;
  const { map, top, left, tableStart } = selectedRect(state);
  const $cell = state.doc.resolve(tableStart + map.map[top * map.width + left]);
  const { tr } = state;
  CellSelection.colSelection($cell).forEachCell((_, pos) => {
    tr.setNodeAttribute(pos, "align", value);
  });
  view.dispatch(tr);
}

export function TableSettings({ editor }: { editor: Editor }) {
  const at = useEditorState({
    editor,
    selector: (now) => tableAt(now.editor.state),
  });
  if (!at) return null;
  const run = (change: () => unknown) => {
    change();
    editor.view.focus();
  };
  const c = editor.commands;

  return (
    <>
      <Group title="Headings">
        <Toggle
          on={at.rowHeads}
          onClick={() => run(() => c.toggleHeaderRow())}
          label="First row"
        />
        <Toggle
          on={at.columnHeads}
          onClick={() => run(() => c.toggleHeaderColumn())}
          label="First column"
        />
      </Group>
      <Group title={`Row ${at.row + 1} of ${at.rows}`}>
        <Do onClick={() => run(() => c.addRowBefore())}>Add above</Do>
        <Do onClick={() => run(() => c.addRowAfter())}>Add below</Do>
        <Do
          disabled={at.rows < 2}
          onClick={() => run(() => c.deleteRow())}
          danger
        >
          Remove row
        </Do>
      </Group>
      <Group title={`Column ${at.column + 1} of ${at.columns}`}>
        <Do onClick={() => run(() => c.addColumnBefore())}>Add before</Do>
        <Do onClick={() => run(() => c.addColumnAfter())}>Add after</Do>
        <Do
          disabled={at.columns < 2}
          onClick={() => run(() => c.deleteColumn())}
          danger
        >
          Remove column
        </Do>
        <span className="flex gap-1">
          {ALIGN.map(({ value, label, icon: Icon }) => (
            <button
              key={label}
              type="button"
              title={`${label} in this column`}
              aria-label={`${label} in this column`}
              aria-pressed={at.align === value}
              onClick={() => run(() => alignColumn(editor, value))}
              className={cn(btn, "w-9 px-0", at.align === value && pressed)}
            >
              <Icon className="size-4" aria-hidden="true" />
            </button>
          ))}
        </span>
      </Group>
      <p className="text-xs leading-relaxed text-muted-foreground">
        Press Tab to go to the next cell; in the last one it adds a row. You can
        also paste a table from Excel or Word.
      </p>
    </>
  );
}

const pressed = "border-primary/50 text-primary hover:border-primary/50";

const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <fieldset>
    <legend className="mb-1.5 text-sm font-medium">{title}</legend>
    <div className="flex flex-wrap gap-2">{children}</div>
  </fieldset>
);

const Toggle = ({
  on,
  label,
  onClick,
}: {
  on: boolean;
  label: string;
  onClick: () => void;
}) => (
  <button
    type="button"
    aria-pressed={on}
    onClick={onClick}
    className={cn(btn, on && pressed)}
  >
    {label}
  </button>
);

const Do = ({
  danger,
  disabled,
  onClick,
  children,
}: {
  danger?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) => (
  <button
    type="button"
    disabled={disabled}
    onClick={onClick}
    className={cn(btn, danger && "text-destructive")}
  >
    {children}
  </button>
);
