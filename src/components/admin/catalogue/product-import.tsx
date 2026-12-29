// src/components/admin/catalogue/product-import.tsx
// Products in Excel: export the list, change it, and import it again. The browser reads the
// file and sends it in parts; first to show what would change, then, on Import, to save.
"use client";

import { FileSpreadsheet, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { FormLayout } from "@/components/admin/shared/forms/form-layout";
import { FormSection } from "@/components/admin/shared/forms/form-section";
import { useLeaveWarning } from "@/components/admin/shared/forms/record-form";
import { Pill } from "@/components/admin/shared/page/badges";
import { btn } from "@/components/admin/shared/styles";
import {
  checkProductRows,
  importProductRows,
} from "@/lib/admin/catalogue/product-import-actions";
import {
  markRepeats,
  type RowResult,
  SHEET_NAME,
  SHEET_RULES,
  type SheetChange,
  type SheetRow,
  toRows,
} from "@/lib/admin/catalogue/product-sheet";
import { readXlsx } from "@/lib/excel/xlsx";
import { cn } from "@/lib/utils";

const MAX_BYTES = 25 * 1024 * 1024;
const PAGE = 50;

const num = (n: number) => n.toLocaleString("en-US");
const products = (n: number) => `${num(n)} ${n === 1 ? "product" : "products"}`;

/** Parts small enough for one request: a number of rows, and not too much text. */
function parts(rows: SheetRow[], most: number) {
  const out: SheetRow[][] = [];
  let size = Number.POSITIVE_INFINITY;
  for (const r of rows) {
    const own = Object.values(r.cells).reduce((n, c) => n + c.length, 0);
    if (size + own > 200_000 || (out.at(-1)?.length ?? 0) >= most) {
      out.push([]);
      size = 0;
    }
    out.at(-1)?.push(r);
    size += own;
  }
  return out;
}

/** Our own messages as they are; anything the browser or server says, in plain words. */
const reason = (e: unknown) =>
  e instanceof Error && e.constructor === Error && !("digest" in e)
    ? e.message
    : navigator.onLine
      ? "This file couldn't be read. Open it in Excel, save it again as .xlsx, and try once more."
      : "You're offline. Choose the file again when you're back online.";

type Step = "start" | "checking" | "ready" | "importing" | "done";
type Kind = RowResult["kind"];

const views: { kind: Kind; label: string }[] = [
  { kind: "problem", label: "Not imported" },
  { kind: "new", label: "New" },
  { kind: "update", label: "Updated" },
];

const Change = ({ c }: { c: SheetChange }) => (
  <li>
    {c.label}
    {c.to === undefined ? (
      " changed"
    ) : (
      <>
        {": "}
        {c.from ? (
          <>
            <span className="line-through decoration-foreground/30">
              {c.from}
            </span>
            {" → "}
          </>
        ) : null}
        <span className="font-medium text-foreground">{c.to || "emptied"}</span>
      </>
    )}
  </li>
);

function ResultLine({ r, done }: { r: RowResult; done: boolean }) {
  return (
    <li className="px-5 py-3.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <p className="min-w-0 text-sm font-medium break-words">{r.name}</p>
        <Pill
          tone={
            r.kind === "problem" ? "red" : r.kind === "new" ? "green" : "blue"
          }
        >
          {r.kind === "problem"
            ? "Not imported"
            : r.kind === "new"
              ? done
                ? "Added"
                : "New"
              : done
                ? "Updated"
                : "Update"}
        </Pill>
        <span className="ml-auto text-xs text-muted-foreground tabular-nums">
          Row {r.row}
        </span>
      </div>
      {r.problem ? (
        <p className="mt-1 text-[13px] text-destructive">{r.problem}</p>
      ) : r.changes.length ? (
        <ul className="mt-1 space-y-0.5 text-[13px] break-words text-muted-foreground">
          {r.changes.map((c) => (
            <Change key={c.label} c={c} />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

export function ProductImport({ total }: { total: number }) {
  const [step, setStep] = useState<Step>("start");
  const [file, setFile] = useState("");
  const [rows, setRows] = useState<SheetRow[]>([]);
  const [results, setResults] = useState<RowResult[]>([]);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string>();
  const [chosen, setChosen] = useState<Kind>();
  const [shown, setShown] = useState(PAGE);
  const [over, setOver] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  useLeaveWarning(step === "importing");

  const busy = step === "checking" || step === "importing";
  const of = (kind: Kind) => results.filter((r) => r.kind === kind);
  const count = (kind: Kind) => of(kind).length;
  const added = count("new");
  const updated = count("update");
  const checked = step === "ready" || step === "importing" || step === "done";
  const tabs = views.filter((t) => count(t.kind));
  const view = tabs.find((t) => t.kind === chosen) ?? tabs[0];
  const lines = view ? of(view.kind) : [];

  const read = async (picked: File) => {
    setStep("checking");
    setFile(picked.name);
    setResults([]);
    setRows([]);
    setProgress(0);
    setError(undefined);
    setChosen(undefined);
    setShown(PAGE);
    try {
      if (picked.size > MAX_BYTES)
        throw new Error("This file is over 25 MB. Import it in smaller parts.");
      const list = toRows(
        await readXlsx(await picked.arrayBuffer(), SHEET_NAME),
      );
      setRows(list);
      const found: RowResult[] = [];
      for (const part of parts(list, 100)) {
        const res = await checkProductRows(part);
        if ("error" in res) throw new Error(res.error);
        found.push(...res.results);
        setProgress(found.length);
      }
      setResults(markRepeats(found));
      setStep("ready");
    } catch (e) {
      setError(reason(e));
      setStep("start");
    }
  };

  const save = async () => {
    const wanted = new Set([...of("new"), ...of("update")].map((r) => r.row));
    const list = rows.filter((r) => wanted.has(r.row));
    setStep("importing");
    setProgress(0);
    setError(undefined);
    let saved = 0;
    try {
      for (const part of parts(list, 25)) {
        const res = await importProductRows(part);
        if ("error" in res) throw new Error(res.error);
        saved += part.length;
        setProgress(saved);
        // What was refused after all, a SKU just taken by somebody else say
        const refused = new Map(
          res.results
            .filter((r) => r.kind === "problem")
            .map((r) => [r.row, r]),
        );
        if (refused.size)
          setResults((now) => now.map((r) => refused.get(r.row) ?? r));
      }
      setStep("done");
    } catch {
      setError(
        `It stopped after ${num(saved)} of ${products(list.length)}. Those are saved. Choose the file again to do the rest.`,
      );
      setStep("start");
      setResults([]);
    }
  };

  const take = (files: FileList | null) => {
    const picked = files?.[0];
    if (picked && !busy) void read(picked);
  };

  return (
    <FormLayout
      label={
        step === "ready"
          ? "Ready to import"
          : step === "done"
            ? "Imported"
            : step === "importing"
              ? "Importing"
              : step === "checking"
                ? "Checking the file"
                : "Import"
      }
      figure={
        step === "importing"
          ? `${num(progress)} of ${num(added + updated)}`
          : step === "checking"
            ? rows.length
              ? `${num(progress)} of ${num(rows.length)}`
              : "Reading…"
            : checked
              ? products(added + updated)
              : "No file yet"
      }
      note={checked ? file : null}
      rows={
        checked
          ? [
              { label: "New products", value: num(added) },
              { label: "Updates", value: num(updated) },
              { label: "Without changes", value: num(count("same")) },
              { label: "Not imported", value: num(count("problem")) },
            ]
          : []
      }
      extra={
        step === "importing" ? (
          "Keep this page open until it's done."
        ) : step === "done" ? (
          <Link
            href={added ? "/admin/products?need=photos" : "/admin/products"}
            className="font-medium text-foreground underline underline-offset-2"
          >
            {added ? "Add photos to the new products" : "Go to the products"}
          </Link>
        ) : step === "ready" && count("problem") ? (
          "The rows with a problem are left out. Correct them in Excel and choose the file again."
        ) : step === "ready" ? null : (
          "Nothing is saved until you've seen what will change."
        )
      }
      save={{
        label:
          step === "ready" && added + updated
            ? `Import ${products(added + updated)}`
            : step === "done"
              ? "Done"
              : "Import",
        onClick: save,
      }}
      state={{ error }}
      pending={step === "importing"}
      dirty={step === "ready" && added + updated > 0}
      disabled={step !== "ready" || !(added + updated)}
    >
      <FormSection title="1. Export">
        <div className="space-y-4">
          <p className="max-w-2xl text-sm text-muted-foreground">
            Everything about each product, on one row. For a part of the list,
            filter the{" "}
            <Link
              href="/admin/products"
              className="font-medium text-primary underline-offset-2 hover:underline"
            >
              products
            </Link>{" "}
            first and export from there.
          </p>
          <div className="flex flex-wrap gap-2">
            <a href="/admin/products/export" className={cn(btn, "h-10")}>
              Export all {products(total)}
            </a>
            <a
              href="/admin/products/export?empty=1"
              className={cn(btn, "h-10")}
            >
              Empty file for new products
            </a>
          </div>
        </div>
      </FormSection>

      <FormSection title="2. Change it in Excel">
        <ul className="max-w-3xl list-disc space-y-1.5 pl-5 text-sm text-muted-foreground marker:text-foreground/30">
          {SHEET_RULES.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
      </FormSection>

      <FormSection title="3. Import">
        <button
          type="button"
          disabled={busy}
          onClick={() => picker.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setOver(!busy);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            take(e.dataTransfer.files);
          }}
          className={cn(
            "grid min-h-36 w-full place-content-center justify-items-center gap-1.5 rounded-xl border border-dashed border-foreground/25 px-4 py-6 text-center text-sm outline-none transition-colors hover:border-primary/50 hover:bg-primary/[0.03] focus-visible:ring-4 focus-visible:ring-primary/15 disabled:pointer-events-none",
            over && "border-primary bg-primary/[0.05]",
          )}
        >
          {busy ? (
            <Loader2
              className="size-5 animate-spin text-muted-foreground"
              aria-hidden="true"
            />
          ) : (
            <FileSpreadsheet
              className="size-5 text-muted-foreground"
              aria-hidden="true"
            />
          )}
          <span className="max-w-full font-medium break-words">
            {busy ? file : checked ? "Choose another file" : "Choose the file"}
          </span>
          <span className="text-xs text-muted-foreground">
            {step === "checking"
              ? "Checking what will change"
              : step === "importing"
                ? "Importing"
                : "Click, or drop the Excel file here"}
          </span>
        </button>
        <input
          ref={picker}
          type="file"
          aria-label="Excel file to import"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          hidden
          onChange={(e) => {
            take(e.target.files);
            // Choosing the same file again, after correcting it, counts too
            e.target.value = "";
          }}
        />
        {checked && !tabs.length ? (
          <p className="mt-4 text-sm text-muted-foreground">
            Nothing in this file is different from what&apos;s saved.
          </p>
        ) : null}
      </FormSection>

      {view ? (
        <section className="admin-card" aria-label="What changes">
          <div className="flex flex-wrap gap-1 border-b border-border/60 p-2.5">
            {tabs.map((t) => (
              <button
                key={t.kind}
                type="button"
                aria-pressed={t.kind === view.kind}
                onClick={() => {
                  setChosen(t.kind);
                  setShown(PAGE);
                }}
                className={cn(
                  "flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60",
                  t.kind === view.kind && "bg-primary/[0.08] text-primary",
                )}
              >
                {t.label}
                <span className="text-xs tabular-nums opacity-80">
                  {num(count(t.kind))}
                </span>
              </button>
            ))}
          </div>
          <ul className="divide-y divide-border/60">
            {lines.slice(0, shown).map((r) => (
              <ResultLine key={r.row} r={r} done={step === "done"} />
            ))}
          </ul>
          {lines.length > shown ? (
            <div className="border-t border-border/60 p-3">
              <button
                type="button"
                onClick={() => setShown(shown + 200)}
                className={cn(btn, "h-10 w-full")}
              >
                Show more ({num(lines.length - shown)} left)
              </button>
            </div>
          ) : null}
        </section>
      ) : null}
    </FormLayout>
  );
}
