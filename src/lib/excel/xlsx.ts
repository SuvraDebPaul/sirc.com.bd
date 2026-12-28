// src/lib/excel/xlsx.ts
// Writes a list as an Excel file (heading row that stays in view, filters, drop-downs) and
// reads the rows back from one saved by Excel, Google Sheets, LibreOffice or WPS.
import { unzip, zip } from "./zip";

export type Cell = string | number;

export type SheetColumn = {
  title: string;
  /** About this many characters. */
  width: number;
  number?: boolean;
  /** Not meant to be changed: grey. */
  fixed?: boolean;
  /** Offered as a drop-down; `strict` refuses anything else. */
  choices?: { list: string[]; strict: boolean };
};

/** The most Excel takes in one cell. */
export const CELL_MAX = 32_767;

/** Rows below the list that get the drop-downs too, for adding more. */
const SPARE_ROWS = 2000;

const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const RELS =
  "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PACKAGE = "http://schemas.openxmlformats.org/package/2006";

const escapeXml = (s: string) =>
  s
    // Excel reads _x0041_ as a character code
    .replace(/_(?=x[0-9A-Fa-f]{4}_)/g, "_x005F_")
    // Not allowed in XML at all
    // biome-ignore lint/suspicious/noControlCharactersInRegex: that's what it removes
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/** 0 → A, 26 → AA */
const letters = (i: number): string =>
  (i >= 26 ? letters(Math.floor(i / 26) - 1) : "") +
  String.fromCharCode(65 + (i % 26));

// Styles, by their place in styles.xml
const PLAIN = 0;
const HEADING = 1;
const TEXT = 2;
const NUMBER = 3;
const FIXED = 4;
const WRAPPED = 5;
const styles = `${HEAD}<styleSheet xmlns="${MAIN}"><fonts count="4"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><sz val="11"/><color rgb="FF8A8A8A"/><name val="Calibri"/></font><font><b/><sz val="14"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF7D1F1A"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="7">${[
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>',
  '<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment vertical="center"/></xf>',
  // Text: Excel would turn a model like 1-2 into a date
  '<xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top"/></xf>',
  '<xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="top"/></xf>',
  '<xf numFmtId="49" fontId="2" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyAlignment="1"><alignment vertical="top"/></xf>',
  '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf>',
  '<xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1"/>',
].join("")}</cellXfs></styleSheet>`;
const TITLE = 6;

const cellXml = (at: string, value: Cell, style: number) =>
  value === ""
    ? ""
    : typeof value === "number"
      ? `<c r="${at}" s="${style}"><v>${value}</v></c>`
      : `<c r="${at}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;

const relations = (list: [type: string, target: string][]) =>
  `${HEAD}<Relationships xmlns="${PACKAGE}/relationships">${list
    .map(
      ([type, target], i) =>
        `<Relationship Id="rId${i + 1}" Type="${RELS}/${type}" Target="${target}"/>`,
    )
    .join("")}</Relationships>`;

/**
 * An Excel file with the list on its first sheet, a sheet of instructions, and a hidden one
 * the drop-downs take their choices from.
 */
export function writeXlsx({
  sheet,
  columns,
  rows,
  guide,
}: {
  sheet: string;
  columns: SheetColumn[];
  rows: Cell[][];
  guide: { sheet: string; title: string; lines: string[] };
}) {
  const last = letters(columns.length - 1);
  const styleOf = (c: SheetColumn) =>
    c.fixed ? FIXED : c.number ? NUMBER : TEXT;
  const lists = columns.flatMap((c, i) => (c.choices ? [{ ...c, i }] : []));

  const listed = `${HEAD}<worksheet xmlns="${MAIN}"><sheetViews><sheetView tabSelected="1" workbookViewId="0"><pane xSplit="1" ySplit="1" topLeftCell="B2" activePane="bottomRight" state="frozen"/><selection pane="bottomRight" activeCell="B2" sqref="B2"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="16" customHeight="1"/><cols>${columns
    .map(
      (c, i) =>
        `<col min="${i + 1}" max="${i + 1}" width="${c.width}" style="${styleOf(c)}" customWidth="1"/>`,
    )
    .join(
      "",
    )}</cols><sheetData><row r="1" ht="24" customHeight="1">${columns.map((c, i) => cellXml(`${letters(i)}1`, c.title, HEADING)).join("")}</row>${rows
    .map(
      (cells, r) =>
        `<row r="${r + 2}" ht="16" customHeight="1">${cells.map((v, i) => cellXml(`${letters(i)}${r + 2}`, v, styleOf(columns[i]))).join("")}</row>`,
    )
    .join("")}</sheetData><autoFilter ref="A1:${last}${rows.length + 1}"/>${
    lists.length
      ? `<dataValidations count="${lists.length}">${lists
          .map(
            ({ title, choices, i }, n) =>
              `<dataValidation type="list" allowBlank="1" showErrorMessage="1" errorStyle="${choices?.strict ? "stop" : "warning"}" errorTitle="${escapeXml(title)}" error="Choose one from the list." sqref="${letters(i)}2:${letters(i)}${rows.length + 1 + SPARE_ROWS}"><formula1>Lists!$${letters(n)}$1:$${letters(n)}$${Math.max(1, choices?.list.length ?? 0)}</formula1></dataValidation>`,
          )
          .join("")}</dataValidations>`
      : ""
  }</worksheet>`;

  const help = `${HEAD}<worksheet xmlns="${MAIN}"><sheetViews><sheetView showGridLines="0" workbookViewId="0"/></sheetViews><cols><col min="1" max="1" width="100" style="${WRAPPED}" customWidth="1"/></cols><sheetData><row r="1" ht="28" customHeight="1">${cellXml("A1", guide.title, TITLE)}</row>${guide.lines
    .map(
      (l, i) => `<row r="${i + 2}">${cellXml(`A${i + 2}`, l, WRAPPED)}</row>`,
    )
    .join("")}</sheetData></worksheet>`;

  const longest = Math.max(0, ...lists.map((l) => l.choices?.list.length ?? 0));
  const choices = `${HEAD}<worksheet xmlns="${MAIN}"><sheetData>${Array.from(
    { length: longest },
    (_, r) =>
      `<row r="${r + 1}">${lists.map((l, n) => cellXml(`${letters(n)}${r + 1}`, l.choices?.list[r] ?? "", PLAIN)).join("")}</row>`,
  ).join("")}</sheetData></worksheet>`;

  const sheetType = (n: number) =>
    `<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`;
  return zip([
    {
      name: "[Content_Types].xml",
      text: `${HEAD}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${[1, 2, 3].map(sheetType).join("")}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
    },
    {
      name: "_rels/.rels",
      text: relations([["officeDocument", "xl/workbook.xml"]]),
    },
    {
      name: "xl/workbook.xml",
      text: `${HEAD}<workbook xmlns="${MAIN}" xmlns:r="${RELS}"><sheets><sheet name="${escapeXml(sheet)}" sheetId="1" r:id="rId1"/><sheet name="${escapeXml(guide.sheet)}" sheetId="2" r:id="rId2"/><sheet name="Lists" sheetId="3" state="hidden" r:id="rId3"/></sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">${escapeXml(sheet)}!$A$1:$${last}$${rows.length + 1}</definedName></definedNames></workbook>`,
    },
    {
      name: "xl/_rels/workbook.xml.rels",
      text: relations([
        ["worksheet", "worksheets/sheet1.xml"],
        ["worksheet", "worksheets/sheet2.xml"],
        ["worksheet", "worksheets/sheet3.xml"],
        ["styles", "styles.xml"],
      ]),
    },
    { name: "xl/styles.xml", text: styles },
    { name: "xl/worksheets/sheet1.xml", text: listed },
    { name: "xl/worksheets/sheet2.xml", text: help },
    { name: "xl/worksheets/sheet3.xml", text: choices },
  ]);
}

/* -------------------------------------------------------------- reading */

const NAMED: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
};
const unescapeXml = (s: string) =>
  s
    .replace(/&(#x?[0-9a-f]+|\w+);/gi, (all, code: string) =>
      code[0] === "#"
        ? String.fromCodePoint(
            /^#x/i.test(code)
              ? Number.parseInt(code.slice(2), 16)
              : Number(code.slice(1)),
          )
        : (NAMED[code] ?? all),
    )
    .replace(/_x([0-9A-Fa-f]{4})_/g, (_, hex: string) =>
      String.fromCharCode(Number.parseInt(hex, 16)),
    )
    .replace(/\r\n?/g, "\n");

const attribute = (tag: string, name: string) =>
  tag.match(new RegExp(`(?:^|\\s)${name}\\s*=\\s*["']([^"']*)["']`))?.[1];

// Some programs put a prefix before every name, as in <x:row>
const elements = (xml: string, name: string) =>
  xml.matchAll(
    new RegExp(
      `<(?:\\w+:)?${name}(\\s[^>]*?)?(?:/>|>([\\s\\S]*?)</(?:\\w+:)?${name}>)`,
      "g",
    ),
  );

/** All the text in a cell, without the reading aids Japanese files have. */
const textIn = (xml: string) => {
  let out = "";
  for (const [, , t] of elements(
    xml.replace(/<(?:\w+:)?rPh\b[\s\S]*?<\/(?:\w+:)?rPh>/g, ""),
    "t",
  ))
    out += t ?? "";
  return unescapeXml(out);
};

const columnOf = (at: string) => {
  let n = 0;
  for (const c of at.replace(/\d+$/, "").toUpperCase())
    n = n * 26 + c.charCodeAt(0) - 64;
  return n - 1;
};

export type SheetLine = {
  /** Its number in Excel. */
  row: number;
  cells: string[];
};

/**
 * The rows of one sheet as text (the first sheet when there's none by that name), without
 * the empty ones. Throws an Error to show when the file can't be read.
 */
export async function readXlsx(
  file: ArrayBuffer,
  sheet: string,
): Promise<SheetLine[]> {
  // What old .xls files and files with a password start with
  if (
    file.byteLength > 4 &&
    new DataView(file).getUint32(0, false) === 0xd0cf11e0
  )
    throw new Error(
      "This file is in the old .xls format or has a password. In Excel, choose Save As, Excel Workbook (.xlsx), without a password.",
    );
  const files = unzip(file);
  const book = await files?.text("xl/workbook.xml");
  if (!files || !book)
    throw new Error("This isn't an Excel file (.xlsx). Choose another one.");
  const links = (await files.text("xl/_rels/workbook.xml.rels")) ?? "";

  const sheets = [...book.matchAll(/<(?:\w+:)?sheet\s([^>]*?)\/?>/g)].map(
    ([, a]) => ({
      name: unescapeXml(attribute(a, "name") ?? ""),
      link: attribute(a, "\\w+:id"),
    }),
  );
  const chosen =
    sheets.find((s) => s.name.toLowerCase() === sheet.toLowerCase()) ??
    sheets[0];
  const target = [...links.matchAll(/<(?:\w+:)?Relationship\s([^>]*?)\/?>/g)]
    .map(([, a]) => a)
    .find((a) => chosen?.link && attribute(a, "Id") === chosen.link);
  const path = (target && attribute(target, "Target")) || "";
  const xml = await files.text(
    path.startsWith("/") ? path.slice(1) : `xl/${path}`,
  );
  if (!xml) throw new Error("The list in this Excel file couldn't be found.");

  const shared: string[] = [];
  const strings = await files.text("xl/sharedStrings.xml");
  if (strings)
    for (const [, , si] of elements(strings, "si"))
      shared.push(textIn(si ?? ""));

  const lines: SheetLine[] = [];
  let number = 0;
  for (const [, rowTag = "", inside = ""] of elements(xml, "row")) {
    number = Number(attribute(rowTag, "r")) || number + 1;
    const cells: string[] = [];
    let column = -1;
    for (const [, tag = "", body = ""] of elements(inside, "c")) {
      const at = attribute(tag, "r");
      column = at ? columnOf(at) : column + 1;
      const type = attribute(tag, "t");
      const v = body.match(/<(?:\w+:)?v(?:\s[^>]*)?>([\s\S]*?)<\//)?.[1] ?? "";
      const value =
        type === "s"
          ? (shared[Number(v)] ?? "")
          : type === "inlineStr"
            ? textIn(body)
            : type === "b"
              ? v === "1"
                ? "Yes"
                : "No"
              : type === "e"
                ? ""
                : type === "str"
                  ? unescapeXml(v)
                  : v === ""
                    ? ""
                    : // 0.1 can be stored as 0.10000000000000001
                      String(Number(Number(v).toPrecision(15)));
      if (column >= 0 && column < 200) cells[column] = value.trim();
    }
    const full = Array.from(cells, (c) => c ?? "");
    if (full.some(Boolean)) lines.push({ row: number, cells: full });
  }
  return lines;
}
