// src/components/catalog/spec-table.tsx
// Technical specifications, grouped like a datasheet:
//   Group name (left) | rows of label → value (right)
import {
  type SpecBlock,
  type SpecSection,
  toSpecSections,
} from "@/lib/catalog/specs";
import type { SpecRow } from "@/lib/catalog/types";

export function SpecTable({ specs }: { specs: SpecRow[] }) {
  const sections = toSpecSections(specs);
  return (
    <div className="overflow-hidden rounded-xl border">
      {sections.map((section, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: titles can repeat ("Function")
        <Section key={i} section={section} />
      ))}
    </div>
  );
}

function Section({ section }: { section: SpecSection }) {
  return (
    <section className="grid border-b last:border-b-0 md:grid-cols-[12rem_minmax(0,1fr)] lg:grid-cols-[14rem_minmax(0,1fr)]">
      <h3 className="bg-muted/50 px-4 py-3 text-sm font-semibold text-foreground md:border-r">
        {section.title}
      </h3>
      <div className="min-w-0 divide-y">
        {section.blocks.map((block, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: blocks are derived and never reorder
          <Block key={i} block={block} />
        ))}
      </div>
    </section>
  );
}

function Block({ block }: { block: SpecBlock }) {
  switch (block.kind) {
    case "heading":
      return null;

    case "note":
      return (
        <p className="px-4 py-2.5 text-xs leading-relaxed text-muted-foreground italic">
          {block.text}
        </p>
      );

    case "list":
      return (
        <dl className="divide-y">
          {block.rows.map((row, i) => (
            <div
              // biome-ignore lint/suspicious/noArrayIndexKey: labels can repeat (e.g. "Operating")
              key={i}
              className="grid gap-0.5 px-4 py-2.5 text-sm transition-colors hover:bg-muted/30 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-6"
            >
              <dt className="text-muted-foreground">{row.label}</dt>
              <dd className="font-medium whitespace-pre-line text-foreground">
                {row.value}
              </dd>
            </div>
          ))}
        </dl>
      );

    case "matrix": {
      const columns = Math.max(
        block.header?.length ?? 0,
        ...block.rows.map((r) => r.length),
      );
      return (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[32rem] text-left text-sm">
            {block.header ? (
              <thead className="text-[11px] tracking-wider text-muted-foreground uppercase">
                <tr className="border-b">
                  {pad(block.header, columns).map((cell, i) => (
                    <th
                      // biome-ignore lint/suspicious/noArrayIndexKey: fixed column order
                      key={i}
                      scope="col"
                      className="px-4 py-2 font-semibold"
                    >
                      {cell}
                    </th>
                  ))}
                </tr>
              </thead>
            ) : null}
            <tbody className="divide-y">
              {block.rows.map((row, r) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: fixed row order
                <tr key={r} className="align-top hover:bg-muted/30">
                  <th
                    scope="row"
                    className="px-4 py-2.5 font-medium whitespace-nowrap text-foreground"
                  >
                    {row[0]}
                  </th>
                  {pad(row, columns)
                    .slice(1)
                    .map((cell, c) => (
                      <td
                        // biome-ignore lint/suspicious/noArrayIndexKey: fixed column order
                        key={c}
                        className="px-4 py-2.5 whitespace-pre-line text-muted-foreground"
                      >
                        {cell}
                      </td>
                    ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
  }
}

const pad = (cells: string[], n: number) =>
  cells.length >= n ? cells : [...cells, ...Array(n - cells.length).fill("")];
