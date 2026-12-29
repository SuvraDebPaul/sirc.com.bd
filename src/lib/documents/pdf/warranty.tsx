// src/lib/documents/pdf/warranty.tsx
// The PDF of a warranty certificate, for products and for repairs.
import "server-only";
import { Document, renderToBuffer, Text, View } from "@react-pdf/renderer";
import { formatDay } from "@/lib/dates";
import { partTitle } from "@/lib/documents/pdf";
import {
  type WarrantyDoc,
  warrantyLead,
  warrantyRows,
} from "@/lib/warranty/document";
import { periodText, warrantyTitle } from "@/lib/warranty/warranty";
import { DocPage, MetaStrip, Parties, SignBlock, TermsText } from "./parts";
import type { QuotationPdfStyle } from "./priced";
import { BRAND, s } from "./styles";

function WarrantyPage({
  w,
  style,
}: {
  w: WarrantyDoc;
  style: QuotationPdfStyle;
}) {
  const repair = w.kind === "REPAIR";
  const cells: [string, string | null][] = [
    ["Certificate Number", w.number],
    ["Issue Date", formatDay(w.issueDate)],
    ["Delivery Challan", w.challanNumber],
    ["Purchase Order No", w.poNumber],
    ["Repair Date", w.serviceDate && formatDay(w.serviceDate)],
    ["Job Reference", w.jobRef],
  ];
  return (
    <DocPage
      kind={warrantyTitle[w.kind]}
      title={partTitle[w.kind]}
      number={w.number}
      pad={w.pad}
      letterhead={w.letterhead}
      style={style}
    >
      <MetaStrip
        cells={cells.filter((c): c is [string, string] => Boolean(c[1]))}
      />
      <Parties
        label="Issued To"
        to={w.to}
        contactName={w.to.company ? w.to.name : null}
        signer={w.signer}
        seller={w.seller}
      />
      <Text style={[s.body, { marginTop: 18 }]}>{warrantyLead(w)}</Text>

      <View style={[s.table, { marginTop: 14 }]}>
        <View style={s.tHead} minPresenceAhead={40}>
          <Text style={s.th}>
            {repair ? "Equipment & repair" : "Product details"}
          </Text>
        </View>
        {warrantyRows(w).map(([label, value]) => (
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

      <View style={[s.attn, { marginTop: 16 }]} wrap={false}>
        <View style={s.attnCell}>
          <Text style={[s.label, { color: BRAND }]}>Warranty Period</Text>
          <Text style={s.attnName}>{periodText(w.months)}</Text>
        </View>
        <View style={[s.attnCell, s.attnRule]}>
          <Text style={s.label}>Valid From</Text>
          <Text style={s.attnName}>{formatDay(w.startDate)}</Text>
        </View>
        <View style={[s.attnCell, s.attnRule]}>
          <Text style={s.label}>Valid Until</Text>
          <Text style={s.attnName}>{formatDay(w.endDate)}</Text>
        </View>
      </View>

      <View style={s.section}>
        <Text style={s.label}>Warranty Terms</Text>
        <View style={s.terms}>
          <TermsText text={w.terms} />
        </View>
      </View>

      <View style={s.signRow} wrap={false}>
        <SignBlock
          width={200}
          image={w.signer?.signatureUrl}
          name={`For ${w.seller.name}`}
          lines={[w.signer?.name, w.signer?.designation]}
        />
      </View>
      {w.voided ? (
        <Text fixed style={s.void}>
          VOID
        </Text>
      ) : null}
    </DocPage>
  );
}

/** One certificate, or all of a challan's in one file, each on a page of its own. */
export function renderWarrantyPdf(
  docs: WarrantyDoc[],
  style: QuotationPdfStyle = "letterhead",
) {
  const [first] = docs;
  return renderToBuffer(
    <Document
      title={
        docs.length > 1
          ? `Warranty certificates ${first.challanNumber ?? ""}`
          : `${warrantyTitle[first.kind]} ${first.number}`
      }
      author={first.seller.name}
      subject={`Warranty for ${first.to.company || first.to.name}`}
      creator={first.seller.name}
      producer={first.seller.name}
    >
      {docs.map((w) => (
        <WarrantyPage key={w.id} w={w} style={style} />
      ))}
    </Document>,
  );
}
