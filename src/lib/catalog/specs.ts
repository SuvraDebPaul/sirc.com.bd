// src/lib/catalog/specs.ts
// Turns the flat {label, value} rows from the import into readable blocks.
//
// The source data mixes three things in one list:
//   { label: "General Specifications", value: "" }          -> a section heading
//   { label: "Function", value: "Range | Resolution | ..." } -> a table header
//   { label: "DC Volts", value: "6 V | 0.001 V | 0.5 % + 3" } -> a table row
//   { label: "Weight", value: "200 g" }                      -> a plain spec
import type { SpecRow } from "./types";

export type SpecBlock =
  | { kind: "heading"; text: string }
  | { kind: "note"; text: string }
  | { kind: "list"; rows: SpecRow[] }
  | { kind: "matrix"; header: string[] | null; rows: string[][] };

const HEADING_MAX = 48;
const isHeaderLabel = (label: string) =>
  /^(function|parameter|model|range)$/i.test(label);

export function toSpecBlocks(specs: SpecRow[]): SpecBlock[] {
  const blocks: SpecBlock[] = [];
  const last = () => blocks[blocks.length - 1];

  for (const { label, value } of specs) {
    if (!label && !value) continue;

    // Label only: short = heading, long = footnote
    if (!value) {
      blocks.push(
        label.length <= HEADING_MAX
          ? { kind: "heading", text: label }
          : { kind: "note", text: label },
      );
      continue;
    }

    // Pipe-separated values belong to a table
    if (value.includes("|")) {
      const cells = value.split("|").map((c) => c.trim());
      const current = last();
      if (isHeaderLabel(label) || current?.kind !== "matrix") {
        blocks.push({
          kind: "matrix",
          header: isHeaderLabel(label) ? [label, ...cells] : null,
          rows: isHeaderLabel(label) ? [] : [[label, ...cells]],
        });
      } else {
        current.rows.push([label, ...cells]);
      }
      continue;
    }

    const current = last();
    if (current?.kind === "list") current.rows.push({ label, value });
    else blocks.push({ kind: "list", rows: [{ label, value }] });
  }

  // A header with no rows under it adds nothing
  return blocks.filter((b) => b.kind !== "matrix" || b.rows.length > 0);
}

/** Labels that only make sense under their heading ("Operating" under "Temperature"). */
const GENERIC_LABEL =
  /^(operating|storage|min(imum)?|max(imum)?|range|resolution|accuracy)$/i;

// Environment and compliance rows are true of every instrument; show them only if
// nothing more telling is left.
const BACKGROUND_LABEL =
  /operating|storage|humidity|altitude|agency|approval|certif|\bemc\b|\bemi\b|vibration|shock|drop|coefficient|warranty|ip rating|ingress|pollution/i;

/** Short, self-explanatory specs for the "Key specifications" tiles. */
export function keySpecs(specs: SpecRow[], take = 6): SpecRow[] {
  const telling: SpecRow[] = [];
  const background: SpecRow[] = [];
  const seen = new Set<string>();
  for (const { label, value } of specs) {
    const key = label.toLowerCase();
    if (!value || seen.has(key) || GENERIC_LABEL.test(label)) continue;
    // Tables and multi-line values don't fit a tile
    if (value.includes("|") || value.includes("\n")) continue;
    if (value.length > 40 || label.length > 40) continue;
    if (/^(y|yes|n|no|n\/a|[-–—]+)$/i.test(value.trim())) continue;
    seen.add(key);
    (BACKGROUND_LABEL.test(label) ? background : telling).push({
      label,
      value,
    });
  }
  return [...telling, ...background].slice(0, take);
}

/**
 * The "At a glance" bullets under the product title.
 * Written features win. Until someone writes them, spec rows stand in, picked to read
 * like features: "CAT rating: CAT III 600 V", and yes/no rows become "Auto shutoff".
 */
export function overviewBullets(
  features: string[],
  specs: SpecRow[],
  take = 6,
): string[] {
  if (features.length) return features.slice(0, take);

  const bullets: string[] = [];
  const seen = new Set<string>();
  for (const { label, value } of specs) {
    if (bullets.length === take) break;
    const key = label.toLowerCase();
    if (!value || seen.has(key) || GENERIC_LABEL.test(label)) continue;
    if (value.includes("|") || label.length > 60 || /^accessor/i.test(label))
      continue;
    seen.add(key);

    if (/^(y|yes)$/i.test(value)) bullets.push(label);
    else if (/^(n|no|n\/a|-|–)$/i.test(value)) continue;
    else if (value.length <= 110)
      bullets.push(`${label}: ${value.replace(/\n+/g, "; ")}`);
  }
  return bullets;
}

/** Spec rows that carry a value (what the "Tech specs" tab counts). */
export const specCount = (specs: SpecRow[]) =>
  specs.filter((s) => s.value).length;

export type SpecSection = { title: string; blocks: SpecBlock[] };

/** Blocks grouped under their heading, for the two-column tech-spec layout. */
export function toSpecSections(specs: SpecRow[]): SpecSection[] {
  const sections: SpecSection[] = [];
  for (const block of toSpecBlocks(specs)) {
    if (block.kind === "heading") {
      sections.push({ title: block.text, blocks: [] });
      continue;
    }
    const current = sections[sections.length - 1];
    if (current) current.blocks.push(block);
    else sections.push({ title: "General", blocks: [block] });
  }
  // A heading straight after another heading ("Temperature" with nothing under it) is dropped
  return sections.filter((s) => s.blocks.length > 0);
}
