// src/components/quotations/repair-sheet.tsx
// The two papers of a repair on its admin page, laid out like the PDFs: the receipt, and the
// service report once it's finished. Server component.
import { formatDay } from "@/lib/quotations/dates";
import { type RepairDoc, reportRows } from "@/lib/repairs/document";
import {
  MetaStrip,
  Parties,
  SheetFrame,
  SignBlock,
  sheetHead,
} from "./sheet-parts";

type Props = { r: RepairDoc; className?: string };

export function RepairReceiptSheet({ r, className }: Props) {
  const [first] = r.visit;
  return (
    <SheetFrame
      kind="Repair receipt"
      number={first.number}
      seller={r.seller}
      className={className}
    >
      <MetaStrip
        cells={[
          ["Received on", formatDay(r.receivedOn)],
          ["Receipt number", first.number],
          ["Brought by", r.broughtBy],
        ]}
      />
      <Parties
        label="Received From"
        to={r.to}
        contactName={r.to.company ? r.to.name : null}
        signer={r.receivedBy}
        seller={r.seller}
      />
      <table className="mt-6 w-full text-left">
        <thead className={sheetHead}>
          <tr>
            <th scope="col" className="w-10 @max-xl:hidden">
              #
            </th>
            <th scope="col">Equipment &amp; problem</th>
            <th scope="col" className="text-right">
              Repair job
            </th>
          </tr>
        </thead>
        <tbody className="divide-y border-b">
          {r.visit.map((j, i) => (
            <tr key={j.id} className="align-top">
              <td className="px-3 py-3 text-muted-foreground tabular-nums @max-xl:hidden">
                {String(i + 1).padStart(2, "0")}
              </td>
              <td className="px-3 py-3 break-words">
                <p className="font-semibold">{j.product.name}</p>
                <p className="text-[13px] font-medium">
                  {[
                    j.product.model && `Model No: ${j.product.model}`,
                    j.product.brand && `Brand: ${j.product.brand}`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                {[
                  ["Serial No", j.serial ?? "Not given"],
                  ["Problem", j.problem],
                  ["Came with", j.accessories.join(", ")],
                  ["Condition", j.condition],
                  ["Promised for", j.promisedOn && formatDay(j.promisedOn)],
                ].map(([label, value]) =>
                  value ? (
                    <p
                      key={label}
                      className="mt-0.5 text-[13px] whitespace-pre-line text-muted-foreground"
                    >
                      <span className="font-semibold text-foreground">
                        {label}:
                      </span>{" "}
                      {value}
                    </p>
                  ) : null,
                )}
              </td>
              <td className="px-3 py-3 text-right font-semibold whitespace-nowrap tabular-nums">
                {j.number}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {r.receiptNote ? (
        <p className="mt-5 whitespace-pre-line text-muted-foreground">
          {r.receiptNote}
        </p>
      ) : null}
      <div className="mt-6 flex flex-wrap justify-between gap-6">
        <SignBlock
          signer={r.receivedBy}
          name={`For ${r.seller.name}`}
          lines={[r.receivedBy?.name, r.receivedBy?.designation]}
        />
        <SignBlock
          name="Handed over by"
          lines={["Name & signature", "Date:"]}
        />
      </div>
    </SheetFrame>
  );
}

export function ServiceReportSheet({ r, className }: Props) {
  const { job } = r;
  return (
    <SheetFrame
      kind="Service report"
      number={job.number}
      seller={r.seller}
      className={className}
    >
      <MetaStrip
        cells={[
          ["Repair job", job.number],
          ["Received on", formatDay(r.receivedOn)],
          ["Finished on", job.finishedOn && formatDay(job.finishedOn)],
          ["Quotation number", job.quotationNumber],
          ["Warranty certificate", job.certificateNumber],
        ]}
      />
      <Parties
        label="Customer"
        to={r.to}
        contactName={r.to.company ? r.to.name : null}
        signer={job.signer}
        seller={r.seller}
      />
      <table className="mt-6 w-full text-left">
        <thead className={sheetHead}>
          <tr>
            <th scope="colgroup" colSpan={2}>
              Equipment &amp; repair
            </th>
          </tr>
        </thead>
        <tbody className="divide-y border-b">
          {reportRows(r).map(([label, value]) => (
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
      <div className="mt-6 flex flex-wrap justify-between gap-6">
        <SignBlock
          signer={job.signer}
          name={`For ${r.seller.name}`}
          lines={[job.signer?.name, job.signer?.designation]}
        />
        <SignBlock
          name="Received by"
          lines={
            job.returnedTo && job.returnedOn
              ? [job.returnedTo, formatDay(job.returnedOn)]
              : ["Name & signature", "Date:"]
          }
        />
      </div>
    </SheetFrame>
  );
}
