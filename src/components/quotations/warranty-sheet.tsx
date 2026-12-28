// src/components/quotations/warranty-sheet.tsx
// A warranty certificate on its admin page, laid out like the PDF. Server component.
import { formatDay } from "@/lib/quotations/dates";
import {
  type WarrantyDoc,
  warrantyLead,
  warrantyRows,
} from "@/lib/warranty/document";
import { periodText, warrantyTitle } from "@/lib/warranty/warranty";
import {
  MetaStrip,
  Parties,
  SheetFrame,
  SheetSection,
  SignBlock,
  sheetHead,
  sheetLabel,
} from "./sheet-parts";

export function WarrantySheet({
  w,
  className,
}: {
  w: WarrantyDoc;
  className?: string;
}) {
  return (
    <SheetFrame
      kind={warrantyTitle[w.kind]}
      number={w.number}
      seller={w.seller}
      ribbon={w.voided ? { label: "Void", tone: "red" } : undefined}
      className={className}
    >
      <MetaStrip
        cells={[
          ["Certificate number", w.number],
          ["Issue date", formatDay(w.issueDate)],
          ["Delivery challan", w.challanNumber],
          ["Purchase order no", w.poNumber],
          ["Repair date", w.serviceDate && formatDay(w.serviceDate)],
          ["Job reference", w.jobRef],
        ]}
      />
      <Parties
        label="Issued To"
        to={w.to}
        contactName={w.to.company ? w.to.name : null}
        signer={w.signer}
        seller={w.seller}
      />
      <p className="mt-6 text-muted-foreground">{warrantyLead(w)}</p>
      <table className="mt-5 w-full text-left">
        <thead className={sheetHead}>
          <tr>
            <th scope="colgroup" colSpan={2}>
              {w.kind === "REPAIR" ? "Equipment & repair" : "Product details"}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y border-b">
          {warrantyRows(w).map(([label, value]) => (
            <tr key={label} className="align-top">
              <th
                scope="row"
                className="w-28 px-3 py-2.5 font-normal text-muted-foreground @xl:w-40"
              >
                {label}
              </th>
              <td className="px-3 py-2.5 font-semibold break-words whitespace-pre-line">
                {value}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <dl className="mt-5 grid gap-x-4 gap-y-3 rounded-md border-l-[3px] border-[#f0a32f] bg-amber-50 px-4 py-3 @md:grid-cols-3">
        {[
          ["Warranty period", periodText(w.months)],
          ["Valid from", formatDay(w.startDate)],
          ["Valid until", formatDay(w.endDate)],
        ].map(([label, value]) => (
          <div key={label}>
            <dt className={sheetLabel}>{label}</dt>
            <dd className="mt-0.5 text-base font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
      <SheetSection title="Warranty terms">
        {w.terms
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean)
          .map((line, i) => (
            <p
              // biome-ignore lint/suspicious/noArrayIndexKey: lines are positional
              key={i}
              className={
                /:$/.test(line) && line.length <= 80
                  ? "mt-2 font-semibold first:mt-0"
                  : "text-muted-foreground"
              }
            >
              {line}
            </p>
          ))}
      </SheetSection>
      <div className="mt-6">
        <SignBlock
          signer={w.signer}
          name={`For ${w.seller.name}`}
          lines={[w.signer?.name, w.signer?.designation]}
        />
      </div>
    </SheetFrame>
  );
}
