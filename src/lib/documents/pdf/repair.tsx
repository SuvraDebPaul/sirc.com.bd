// src/lib/documents/pdf/repair.tsx
// The PDFs of a repair: the receipt when equipment comes in, and the service report.
import "server-only";
import { renderToBuffer, Text, View } from "@react-pdf/renderer";
import { formatDay } from "@/lib/dates";
import { type RepairDoc, reportRows } from "@/lib/repairs/document";
import { equipmentName } from "@/lib/repairs/repairs";
import { DocFrame, MetaStrip, ModelBrand, Parties, SignBlock } from "./parts";
import type { QuotationPdfStyle } from "./priced";
import { INK, s } from "./styles";

/** What the customer gets when leaving equipment: everything from that visit. */
function RepairReceiptPdf({
  r,
  style,
}: {
  r: RepairDoc;
  style: QuotationPdfStyle;
}) {
  const [first] = r.visit;
  const promised = [...new Set(r.visit.map((j) => j.promisedOn))];
  const samePromise = promised.length === 1 ? promised[0] : null;
  return (
    <DocFrame
      kind="Repair Receipt"
      number={first.number}
      subject={`Equipment received from ${r.to.company || r.to.name}`}
      seller={r.seller}
      pad={r.pad}
      letterhead={r.letterhead}
      style={style}
    >
      <MetaStrip
        cells={(
          [
            ["Received On", formatDay(r.receivedOn)],
            ["Receipt Number", first.number],
            ["Promised For", samePromise && formatDay(samePromise)],
            ["Brought By", r.broughtBy],
          ] as [string, string | null][]
        ).filter((c): c is [string, string] => Boolean(c[1]))}
      />
      <Parties
        label="Received From"
        to={r.to}
        contactName={r.to.company ? r.to.name : null}
        signer={r.receivedBy}
        seller={r.seller}
      />
      <View style={s.table}>
        <View style={s.tHead} fixed>
          <Text style={[s.th, s.cNo]}>#</Text>
          <Text style={[s.th, s.cDesc]}>Equipment &amp; problem</Text>
          <Text style={[s.th, s.cCount]}>Repair job</Text>
        </View>
        {r.visit.map((j, i) => (
          <View
            key={j.id}
            style={[s.tRow, { paddingVertical: 7 }]}
            wrap={j.problem.length + (j.condition?.length ?? 0) > 700}
          >
            <Text style={[s.cNo, s.quiet]}>
              {String(i + 1).padStart(2, "0")}
            </Text>
            <View style={s.cDesc}>
              <Text style={s.itemName}>{j.product.name}</Text>
              <View style={s.itemDetails}>
                <ModelBrand item={j.product} inline />
                <Text style={{ marginTop: 2, color: INK }}>
                  <Text style={s.bold}>Serial No: </Text>
                  {j.serial ?? "Not given"}
                </Text>
                {(
                  [
                    ["Problem", j.problem],
                    ["Came with", j.accessories.join(", ")],
                    ["Condition", j.condition],
                    [
                      "Promised for",
                      samePromise || !j.promisedOn
                        ? null
                        : formatDay(j.promisedOn),
                    ],
                  ] as [string, string | null][]
                ).map(([label, value]) =>
                  value ? (
                    <Text key={label} style={{ marginTop: 2 }}>
                      <Text style={[s.bold, { color: INK }]}>{label}: </Text>
                      {value}
                    </Text>
                  ) : null,
                )}
              </View>
            </View>
            <Text style={[s.cCount, s.bold]}>{j.number}</Text>
          </View>
        ))}
      </View>
      <View wrap={false}>
        {r.receiptNote ? (
          <Text style={[s.body, { marginTop: 16 }]}>{r.receiptNote}</Text>
        ) : null}
        <View style={[s.signRow, { marginTop: 14 }]}>
          <SignBlock
            width={200}
            image={r.receivedBy?.signatureUrl}
            name={`For ${r.seller.name}`}
            lines={[r.receivedBy?.name, r.receivedBy?.designation]}
          />
          <SignBlock
            width={200}
            name="Handed over by"
            lines={["Name & signature", "Date:"]}
          />
        </View>
      </View>
    </DocFrame>
  );
}

/** Goes back with the equipment: what was wrong and what was done. */
function ServiceReportPdf({
  r,
  style,
}: {
  r: RepairDoc;
  style: QuotationPdfStyle;
}) {
  const { job } = r;
  const cells: [string, string | null][] = [
    ["Repair Job", job.number],
    ["Received On", formatDay(r.receivedOn)],
    ["Finished On", job.finishedOn && formatDay(job.finishedOn)],
    ["Quotation Number", job.quotationNumber],
    ["Warranty Certificate", job.certificateNumber],
  ];
  return (
    <DocFrame
      kind="Service Report"
      number={job.number}
      subject={`Repair of ${equipmentName({ ...job.product, productName: job.product.name })}`}
      seller={r.seller}
      pad={r.pad}
      letterhead={r.letterhead}
      style={style}
    >
      <MetaStrip
        cells={cells.filter((c): c is [string, string] => Boolean(c[1]))}
      />
      <Parties
        label="Customer"
        to={r.to}
        contactName={r.to.company ? r.to.name : null}
        signer={job.signer}
        seller={r.seller}
      />
      <View style={s.table}>
        <View style={s.tHead} minPresenceAhead={40}>
          <Text style={s.th}>Equipment &amp; repair</Text>
        </View>
        {reportRows(r).map(([label, value]) => (
          <View
            key={label}
            style={[s.tRow, { paddingVertical: 6 }]}
            wrap={value.length > 400}
          >
            <Text style={s.detailName}>{label}</Text>
            <Text style={s.detailValue}>{value}</Text>
          </View>
        ))}
      </View>
      <View style={[s.signRow, { marginTop: 30 }]} wrap={false}>
        <SignBlock
          width={200}
          image={job.signer?.signatureUrl}
          name={`For ${r.seller.name}`}
          lines={[job.signer?.name, job.signer?.designation]}
        />
        <SignBlock
          width={200}
          name="Received by"
          lines={
            job.returnedTo && job.returnedOn
              ? [job.returnedTo, formatDay(job.returnedOn)]
              : ["Name & signature", "Date:"]
          }
        />
      </View>
    </DocFrame>
  );
}

export function renderRepairPdf(
  r: RepairDoc,
  paper: "receipt" | "report",
  style: QuotationPdfStyle = "letterhead",
) {
  return renderToBuffer(
    paper === "receipt" ? (
      <RepairReceiptPdf r={r} style={style} />
    ) : (
      <ServiceReportPdf r={r} style={style} />
    ),
  );
}
