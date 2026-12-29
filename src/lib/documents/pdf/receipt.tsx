// src/lib/documents/pdf/receipt.tsx
// The PDF of a money receipt.
import "server-only";
import { renderToBuffer, Text, View } from "@react-pdf/renderer";
import { formatDay } from "@/lib/dates";
import { poLabel } from "@/lib/documents/customer-po";
import type { ReceiptDoc } from "@/lib/payments/document";
import { money2, takaInWords } from "@/lib/quotations/totals";
import { DocFrame, MetaStrip, Parties, SignBlock } from "./parts";
import type { QuotationPdfStyle } from "./priced";
import { s } from "./styles";

function ReceiptPdf({ r, style }: { r: ReceiptDoc; style: QuotationPdfStyle }) {
  const by = r.receivedBy;
  return (
    <DocFrame
      kind="Money Receipt"
      number={r.number}
      subject={`Payment from ${r.from.company || r.from.name}`}
      seller={r.seller}
      pad={r.pad}
      letterhead={r.letterhead}
      style={style}
    >
      <MetaStrip
        cells={[
          ["Payment Date", formatDay(r.date)],
          ["Payment Mode", r.mode],
          ...(r.reference
            ? [["Reference", r.reference] as [string, string]]
            : []),
          ["Receipt Number", r.number],
        ]}
      />
      <Parties
        label="Received From"
        to={r.from}
        contactName={r.from.company ? r.from.name : null}
        signer={by}
        seller={r.seller}
      />

      {/* The amount: the one maroon block, with the words beside it */}
      <View style={s.received} wrap={false}>
        <View style={s.receivedWords}>
          <Text style={s.label}>Amount in words</Text>
          <Text style={s.wordsText}>{takaInWords(r.amount)}</Text>
          {r.bankCharges > 0 ? (
            <Text style={[s.quiet, { marginTop: 5, fontSize: 8 }]}>
              Bank charges deducted: BDT {money2(r.bankCharges)}
            </Text>
          ) : null}
          {r.taxDeducted > 0 ? (
            <Text style={[s.quiet, { marginTop: 5, fontSize: 8 }]}>
              VAT/AIT deducted at source: BDT {money2(r.taxDeducted)}
            </Text>
          ) : null}
        </View>
        <View style={s.receivedAmount}>
          <Text style={s.grandLabel}>AMOUNT RECEIVED</Text>
          <Text style={{ fontFamily: "Helvetica-Bold", fontSize: 17 }}>
            BDT {money2(r.amount)}
          </Text>
        </View>
      </View>

      {r.allocations.length || r.refunds.length ? (
        <View style={s.table}>
          <View style={s.tHead} fixed>
            <Text style={[s.th, { flex: 1 }]}>Payment for invoice</Text>
            <Text style={[s.th, s.cDate]}>Invoice date</Text>
            <Text style={[s.th, s.cMoney]}>Invoice amount</Text>
            <Text style={[s.th, s.cMoney]}>Amount paid</Text>
          </View>
          {r.allocations.map((a) => (
            <View key={a.invoiceId} style={s.tRow} wrap={false}>
              <View style={{ flex: 1, paddingRight: 8 }}>
                <Text style={s.bold}>{a.invoiceNumber}</Text>
                {a.po ? (
                  <Text style={[s.quiet, { fontSize: 8, marginTop: 2 }]}>
                    PO No: {poLabel(a.po)}
                  </Text>
                ) : null}
              </View>
              <Text style={s.cDate}>{formatDay(a.invoiceDate)}</Text>
              <Text style={s.cMoney}>{money2(a.invoiceTotal)}</Text>
              <Text style={[s.cMoney, s.bold]}>{money2(a.amount)}</Text>
            </View>
          ))}
          {r.unused > 0 ? (
            <View style={s.tRow} wrap={false}>
              <Text style={{ flex: 1 }}>
                {r.po
                  ? `Advance against PO No: ${poLabel(r.po)}`
                  : "Advance, to be adjusted against future invoices"}
              </Text>
              <Text style={[s.cMoney, s.bold]}>{money2(r.unused)}</Text>
            </View>
          ) : null}
          {r.refunds.map((f) => (
            <View key={f.id} style={s.tRow} wrap={false}>
              <Text style={{ flex: 1 }}>
                Paid back on {formatDay(f.date)}, refund {f.number}
              </Text>
              <Text style={[s.cMoney, s.bold]}>{money2(f.amount)}</Text>
            </View>
          ))}
        </View>
      ) : (
        <Text style={[s.body, { marginTop: 18 }]}>
          {r.po
            ? `Received as an advance against PO No: ${poLabel(r.po)}.`
            : "Received as an advance, to be adjusted against future invoices."}
        </Text>
      )}

      {r.notes ? (
        <View style={s.section}>
          <Text style={s.label}>Notes</Text>
          <Text style={s.body}>{r.notes}</Text>
        </View>
      ) : null}

      <View style={s.signRow} wrap={false}>
        <SignBlock
          lead="Received by,"
          image={by?.signatureUrl}
          name={by?.name ?? r.seller.name}
          lines={[by?.designation, by ? r.seller.name : null]}
        />
        <SignBlock
          lead=" "
          name="Authorised signature"
          lines={[`For ${r.seller.name}`]}
        />
      </View>
      {r.receiptNote ? (
        <Text style={[s.quiet, { marginTop: 20, fontSize: 8 }]}>
          {r.receiptNote}
        </Text>
      ) : null}
    </DocFrame>
  );
}

export function renderReceiptPdf(
  r: ReceiptDoc,
  style: QuotationPdfStyle = "letterhead",
) {
  return renderToBuffer(<ReceiptPdf r={r} style={style} />);
}
