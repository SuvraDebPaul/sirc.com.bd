// src/lib/admin/product-import-actions.ts
// Importing products from Excel, a part of the file at a time: the browser reads the file and
// sends its rows, first to see what would change and then to save. Staff may import; each
// action checks the session.
"use server";

import { z } from "zod";
import {
  type RowResult,
  SHEET_COLUMNS,
  type SheetRow,
} from "@/lib/catalog/sheet";
import { CELL_MAX } from "@/lib/excel/xlsx";
import { checkRows, saveRows } from "./product-import";

const columns = SHEET_COLUMNS.map((c) => c.key);
const rowsSchema = z
  .array(
    z.object({
      row: z.number().int().positive(),
      cells: z.partialRecord(z.enum(columns), z.string().max(CELL_MAX)),
    }),
  )
  .min(1)
  .max(100);

type Answer = { results: RowResult[] } | { error: string };

async function answer(
  rows: SheetRow[],
  work: (rows: SheetRow[]) => Promise<RowResult[]>,
): Promise<Answer> {
  const parsed = rowsSchema.safeParse(rows);
  if (!parsed.success)
    return { error: "This file couldn't be read. Export a fresh one." };
  return { results: await work(parsed.data) };
}

export async function checkProductRows(rows: SheetRow[]) {
  return answer(rows, checkRows);
}

export async function importProductRows(rows: SheetRow[]) {
  return answer(rows, saveRows);
}
