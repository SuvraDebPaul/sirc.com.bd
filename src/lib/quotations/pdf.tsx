// src/lib/quotations/pdf.tsx
// Every document SIRC sends, as an A4 PDF in one design: quotation, invoice, money receipt,
// delivery challan, purchase order, warranty certificate and the two repair papers. Two styles:
//   "letterhead": the uploaded letterhead artwork (or a built-in drawing) behind each page;
//   "pad": the same layout without it, for paper that has the letterhead already printed.
// The clear space at the top and bottom comes from Settings (pad margins) in both.
// Built with @react-pdf/renderer on the server. The PDF's built-in Helvetica has no ৳
// sign, so amounts read "BDT 153,500.00".
import "server-only";
import {
  Document,
  Font,
  Image,
  Page,
  Path,
  Polygon,
  Rect,
  renderToBuffer,
  StyleSheet,
  Svg,
  Text,
  View,
} from "@react-pdf/renderer";
import type { ReactNode } from "react";
import { type PoRef, poLabel } from "@/lib/customer-po/po";
import type { DeliveryDoc } from "../deliveries/document";
import type { DocSigner } from "../documents/signer";
import type { ReceiptDoc } from "../payments/document";
import type { PurchaseDoc } from "../purchases/document";
import { type RepairDoc, reportRows } from "../repairs/document";
import { equipmentName } from "../repairs/repairs";
import {
  type WarrantyDoc,
  warrantyLead,
  warrantyRows,
} from "../warranty/document";
import { periodText, warrantyTitle } from "../warranty/warranty";
import { formatDay } from "./dates";
import type { QuotationDoc } from "./document";
import { pdfThumbUrl } from "./form";
import { LOGO_PNG_BASE64 } from "./logo";
import {
  addressee,
  DEFAULT_ORIGIN,
  plainLabel,
  qtyShort,
  splitLines,
} from "./text";
import { formatPercent, money2, quotationTotals, takaInWords } from "./totals";
import { WATERMARK_PNG_BASE64, WATERMARK_RATIO } from "./watermark";

export type QuotationPdfStyle = "letterhead" | "pad";

/** What the PDF prints. Quotations and invoices both map onto it. */
export type PrintDoc = Pick<
  QuotationDoc,
  | "number"
  | "to"
  | "attention"
  | "subject"
  | "items"
  | "subtotal"
  | "discount"
  | "discountPercent"
  | "deliveryFee"
  | "adjustment"
  | "adjustmentLabel"
  | "vatPercent"
  | "vatAmount"
  | "aitPercent"
  | "aitAmount"
  | "total"
  | "notes"
  | "terms"
  | "signer"
  | "closing"
  | "pad"
  | "seller"
> & {
  kind: "Quotation" | "Invoice" | "Credit Note";
  /** "Quotation For", "Bill To". */
  forLabel: string;
  /** Label/value rows beside the customer (dates, reference…). */
  dates: [string, string][];
  /** Short terms under the notes (delivery, warranty, payment); empty ones are skipped. */
  quick: [string, string | null][];
  /** Invoices: payments applied so far; adds "Payment Made" and "Balance Due". */
  paid?: number;
  /** Invoices: taken off by credit notes. */
  credited?: number;
  /** Uploaded letterhead artwork (full page); else the built-in drawing. */
  letterhead?: string | null;
  /** Invoices: the customer's purchase order. */
  po?: PoRef | null;
};

const BRAND = "#962926";
const ACCENT = "#f0a32f";
const INK = "#222222";
const MUTED = "#555555";
const RULE = "#c9c9c9";

// Never break words with hyphens ("Hun-dred"): wrap whole words only
Font.registerHyphenationCallback((word) => [word]);

const LINE = "#e6e0de";
const TINT = "#f8f4f3";
const SOFT_INK = "#454545";

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MM = 2.8346;
/** Clear of the letterhead's side bar on the left. */
const PAD_LEFT = 52;
const PAD_RIGHT = 40;

const s = StyleSheet.create({
  page: {
    fontFamily: "Helvetica",
    fontSize: 9,
    color: INK,
    lineHeight: 1.4,
  },
  bold: { fontFamily: "Helvetica-Bold" },
  itemDetails: { color: MUTED, fontSize: 8.75 },
  detailHead: {
    fontFamily: "Helvetica-Bold",
    fontSize: 8.5,
    marginTop: 4,
    color: INK,
  },
  /** Trimmed signature image: at most 40pt tall, left-aligned above the name. */
  signature: {
    height: 40,
    maxWidth: 150,
    objectFit: "contain",
    objectPosition: "left",
    marginBottom: 4,
  },
  signLine: {
    borderTopWidth: 0.6,
    borderTopColor: RULE,
    paddingTop: 2,
  },
  label: {
    fontFamily: "Helvetica-Bold",
    fontSize: 6.8,
    letterSpacing: 1,
    color: MUTED,
    textTransform: "uppercase",
    marginBottom: 4,
  },
  // Title, beside the letterhead's logo
  titleBlock: { position: "absolute", left: PAD_LEFT, top: 40 },
  title: { fontSize: 24, letterSpacing: 4, color: BRAND, lineHeight: 1 },
  titleOver: {
    fontFamily: "Helvetica-Bold",
    fontSize: 8.5,
    letterSpacing: 2.4,
    color: MUTED,
    lineHeight: 1,
    marginBottom: 6,
  },
  titleRule: { width: 34, height: 2, backgroundColor: ACCENT, marginTop: 7 },
  number: {
    fontFamily: "Helvetica-Bold",
    fontSize: 10.5,
    letterSpacing: 0.5,
    marginTop: 6,
  },
  continued: {
    position: "absolute",
    left: PAD_LEFT,
    right: PAD_RIGHT,
    fontFamily: "Helvetica-Bold",
    fontSize: 7,
    letterSpacing: 1.2,
    color: BRAND,
  },
  // Summary strip
  meta: {
    flexDirection: "row",
    backgroundColor: TINT,
    borderRadius: 4,
    paddingVertical: 9,
  },
  metaCell: { flex: 1, paddingHorizontal: 12 },
  metaRule: { borderLeftWidth: 0.75, borderLeftColor: LINE },
  metaValue: { fontFamily: "Helvetica-Bold", fontSize: 9.5 },
  // Parties
  parties: { flexDirection: "row", marginTop: 20 },
  party: { flex: 1, paddingRight: 24 },
  contact: { width: 190 },
  contactLine: { flexDirection: "row", alignItems: "center", marginTop: 2 },
  contactIcon: { width: 8.5, height: 8.5, marginRight: 5 },
  partyName: { fontFamily: "Helvetica-Bold", fontSize: 11.5, marginBottom: 2 },
  quiet: { color: MUTED },
  attn: {
    flexDirection: "row",
    marginTop: 18,
    backgroundColor: "#fdf5e6",
    borderLeftWidth: 3,
    borderLeftColor: ACCENT,
    borderRadius: 3,
    paddingVertical: 9,
    paddingLeft: 12,
    paddingRight: 12,
  },
  attnCell: { flex: 1 },
  attnSide: { width: 180, paddingRight: 12 },
  attnName: { fontFamily: "Helvetica-Bold", fontSize: 11 },
  subjectText: { fontFamily: "Helvetica-Bold", fontSize: 10 },
  // Table
  table: { marginTop: 20 },
  // Header: a tinted band, every label centred top to bottom (one or two lines)
  tHead: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 26,
    backgroundColor: TINT,
    borderBottomWidth: 1.2,
    borderBottomColor: BRAND,
    paddingVertical: 5,
    paddingHorizontal: 8,
  },
  th: {
    fontFamily: "Helvetica-Bold",
    fontSize: 6.8,
    letterSpacing: 0.8,
    lineHeight: 1.3,
    color: BRAND,
    textTransform: "uppercase",
  },
  // Rows share the header's side padding, so every column lines up
  tRow: {
    flexDirection: "row",
    borderBottomWidth: 0.6,
    borderBottomColor: LINE,
    paddingVertical: 9,
    paddingHorizontal: 8,
  },
  cNo: { width: 22 },
  cDesc: { flex: 1, paddingRight: 10 },
  cOrigin: { width: 62, textAlign: "center" },
  cQty: { width: 34, textAlign: "center" },
  cUnit: { width: 74, textAlign: "right" },
  cAmt: { width: 78, textAlign: "right" },
  itemName: { fontFamily: "Helvetica-Bold", fontSize: 9.5, marginBottom: 2 },
  thumb: {
    position: "absolute",
    left: 0,
    top: 0,
    width: 40,
    height: 40,
    objectFit: "contain",
    borderWidth: 0.5,
    borderColor: LINE,
    borderRadius: 3,
  },
  unit: { fontSize: 7.5, color: MUTED },
  // Words + totals
  summary: { flexDirection: "row", marginTop: 14 },
  words: { flex: 1, paddingRight: 28, paddingTop: 3, minWidth: 0 },
  wordsText: { fontFamily: "Helvetica-Oblique" },
  totals: { width: 236 },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 3.5,
  },
  grand: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: BRAND,
    color: "#ffffff",
    borderRadius: 3,
    paddingVertical: 8,
    paddingHorizontal: 10,
    marginTop: 6,
  },
  grandLabel: {
    fontFamily: "Helvetica-Bold",
    fontSize: 8.5,
    letterSpacing: 0.8,
  },
  grandValue: { fontFamily: "Helvetica-Bold", fontSize: 12 },
  due: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderWidth: 1,
    borderColor: BRAND,
    color: BRAND,
    borderRadius: 3,
    paddingVertical: 6,
    paddingHorizontal: 10,
    marginTop: 4,
  },
  // Terms
  quick: {
    flexDirection: "row",
    marginTop: 22,
    borderTopWidth: 0.6,
    borderBottomWidth: 0.6,
    borderColor: LINE,
    paddingVertical: 10,
  },
  quickCell: { flex: 1, paddingRight: 14 },
  section: { marginTop: 18 },
  body: { color: SOFT_INK },
  terms: { fontSize: 8.2, color: SOFT_INK, lineHeight: 1.5 },
  termHead: { fontFamily: "Helvetica-Bold", color: INK, marginTop: 5 },
  // Money receipt
  received: {
    flexDirection: "row",
    alignItems: "stretch",
    marginTop: 20,
    borderWidth: 0.75,
    borderColor: LINE,
    borderRadius: 4,
  },
  receivedWords: { flex: 1, paddingVertical: 12, paddingHorizontal: 14 },
  receivedAmount: {
    width: 210,
    justifyContent: "center",
    alignItems: "flex-end",
    backgroundColor: BRAND,
    color: "#ffffff",
    borderTopRightRadius: 4,
    borderBottomRightRadius: 4,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  cDate: { width: 90 },
  cMoney: { width: 104, textAlign: "right" },
  // Delivery challan
  cCount: { width: 80, textAlign: "right" },
  countRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 9,
    paddingHorizontal: 8,
  },
  attnRule: {
    borderLeftWidth: 0.75,
    borderLeftColor: "#ecd9b6",
    paddingLeft: 14,
  },
  // Warranty certificate
  detailName: { width: 104, color: MUTED },
  detailValue: { flex: 1, fontFamily: "Helvetica-Bold" },
  void: {
    position: "absolute",
    top: 330,
    left: 110,
    fontFamily: "Helvetica-Bold",
    fontSize: 130,
    letterSpacing: 14,
    lineHeight: 1,
    color: "#c62828",
    opacity: 0.16,
    transform: "rotate(-28deg)",
  },
  // Sign-off
  signRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 26,
  },
  signName: { fontFamily: "Helvetica-Bold", fontSize: 10, marginTop: 2 },
  pageNo: {
    position: "absolute",
    left: PAD_LEFT,
    right: PAD_RIGHT,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 7.2,
    color: MUTED,
  },
});

/* ------------------------------------------------------------ letterhead */

/** Faded logo behind the page, maroon bar down the left, stripes along the bottom, logo top right. */
function Letterhead() {
  return (
    <View
      fixed
      style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
    >
      <Image
        src={`data:image/png;base64,${WATERMARK_PNG_BASE64}`}
        style={{
          position: "absolute",
          width: 390,
          height: 390 * WATERMARK_RATIO,
          left: (PAGE_W - 390) / 2 + 10,
          top: (PAGE_H - 390 * WATERMARK_RATIO) / 2 + 20,
        }}
      />
      <Svg
        width={PAGE_W}
        height={PAGE_H}
        style={{ position: "absolute", top: 0, left: 0 }}
      >
        {/* side bar */}
        <Polygon points="0,108 15,118 15,712 0,722" fill={BRAND} />
        {/* bottom stripes with two light cuts */}
        <Polygon
          points={`0,812 ${PAGE_W},812 ${PAGE_W},824 0,824`}
          fill={BRAND}
        />
        <Polygon
          points={`0,824 ${PAGE_W},824 ${PAGE_W},${PAGE_H} 0,${PAGE_H}`}
          fill={ACCENT}
        />
        <Polygon points="452,824 466,812 474,812 460,824" fill="#ffffff" />
        <Polygon
          points={`124,${PAGE_H} 140,824 147,824 131,${PAGE_H}`}
          fill="#ffffff"
        />
      </Svg>
      <Image
        src={`data:image/png;base64,${LOGO_PNG_BASE64}`}
        style={{ position: "absolute", top: 20, right: 38, width: 84 }}
      />
    </View>
  );
}

/* --------------------------------------------------------------- helpers */

/** Terms text: a short line ending in ":" is a heading, the rest are paragraphs. */
function TermsText({ text }: { text: string }) {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  return (
    <View>
      {lines.map((line, i) =>
        /:$/.test(line) && line.length <= 80 ? (
          // biome-ignore lint/suspicious/noArrayIndexKey: lines are positional
          <Text key={i} style={s.termHead} minPresenceAhead={24}>
            {line}
          </Text>
        ) : (
          // biome-ignore lint/suspicious/noArrayIndexKey: lines are positional
          <Text key={i}>{line}</Text>
        ),
      )}
    </View>
  );
}

/** Address text to lines, as typed (long lines wrap on their own). */
const addressLines = (text: string) =>
  text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

type Item = QuotationDoc["items"][number];

/** Rough height of a line item, to let very long ones break across pages. */
const lineCount = (item: Item) =>
  splitLines(item.highlights).length +
  splitLines(item.inTheBox).length +
  splitLines(item.details).length +
  6;

/** Model and brand stand out, in bold dark ink. */
function ModelBrand({
  item,
  top = 0,
  inline = false,
}: {
  item: { model: string | null; brand: string | null };
  top?: number;
  /** Both on one line, for the challan. */
  inline?: boolean;
}) {
  const facts = (
    [
      ["Model No", item.model],
      ["Brand", item.brand],
    ] as [string, string | null][]
  ).filter(([, v]) => v);
  if (!facts.length) return null;
  if (inline)
    return (
      <Text style={{ fontFamily: "Helvetica-Bold", color: INK }}>
        {facts.map(([label, value]) => `${label}: ${value}`).join("   ·   ")}
      </Text>
    );
  return (
    <View style={{ marginTop: top }}>
      {facts.map(([label, value]) => (
        <Text key={label} style={{ fontFamily: "Helvetica-Bold", color: INK }}>
          {label}: {value}
        </Text>
      ))}
    </View>
  );
}

/**
 * Under the item name, in this order: highlights, what it includes, model and brand, then
 * anything else. Empty parts are left out; country of origin has its own column.
 */
function ItemDetails({ item }: { item: Item }) {
  const highlights = splitLines(item.highlights);
  const inTheBox = splitLines(item.inTheBox);
  return (
    <View style={s.itemDetails}>
      {highlights.length
        ? highlights.map((h, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: lines are positional
            <Text key={i}>• {h}</Text>
          ))
        : null}
      {inTheBox.length ? (
        <>
          <Text style={s.detailHead}>Includes</Text>
          {inTheBox.map((h, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: lines are positional
            <Text key={i}>• {h}</Text>
          ))}
        </>
      ) : null}
      <ModelBrand
        item={item}
        top={highlights.length || inTheBox.length ? 3 : 0}
      />
      {item.details ? (
        <Text style={{ marginTop: item.model || item.brand ? 2 : 0 }}>
          {item.details}
        </Text>
      ) : null}
    </View>
  );
}

/** The letterhead behind every page: the uploaded artwork, else the built-in drawing. */
function LetterheadLayer({ image }: { image?: string | null }) {
  if (!image) return <Letterhead />;
  return (
    <View
      fixed
      style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
    >
      <Image
        src={image}
        style={{ position: "absolute", width: PAGE_W, height: PAGE_H }}
      />
    </View>
  );
}

/** Small line icons (Lucide shapes) for the contact block. */
function ContactLine({ icon, text }: { icon: "phone" | "mail"; text: string }) {
  if (!text) return null;
  const stroke = { stroke: BRAND, strokeWidth: 2, fill: "none" } as const;
  return (
    <View style={s.contactLine}>
      <Svg viewBox="0 0 24 24" style={s.contactIcon}>
        {icon === "phone" ? (
          <>
            <Rect
              x="5"
              y="2"
              width="14"
              height="20"
              rx="2"
              ry="2"
              {...stroke}
            />
            <Path d="M12 18h.01" {...stroke} strokeLinecap="round" />
          </>
        ) : (
          <>
            <Rect
              x="2"
              y="4"
              width="20"
              height="16"
              rx="2"
              ry="2"
              {...stroke}
            />
            <Path d="M22 7l-10 6L2 7" {...stroke} strokeLinejoin="round" />
          </>
        )}
      </Svg>
      <Text style={s.quiet}>{text}</Text>
    </View>
  );
}

function TotalLine({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.totalRow}>
      <Text style={s.quiet}>{label}</Text>
      <Text>{value}</Text>
    </View>
  );
}

type PageProps = {
  kind: string;
  /** A long title in two parts: a small line, then the title. */
  title?: { over?: string; text: string; size: number };
  number: string;
  pad: QuotationDoc["pad"];
  letterhead?: string | null;
  style: QuotationPdfStyle;
  children: ReactNode;
};

/** One document in a file of its own. */
function DocFrame({
  subject,
  seller,
  ...page
}: PageProps & { subject: string; seller: QuotationDoc["seller"] }) {
  return (
    <Document
      title={`${page.kind} ${page.number}`}
      author={seller.name}
      subject={subject}
      creator={seller.name}
      producer={seller.name}
    >
      <DocPage {...page} />
    </Document>
  );
}

/**
 * The page every document shares: letterhead, title, later-page marker, page numbers (which
 * start again when a file holds several documents).
 */
function DocPage({
  kind,
  title,
  number,
  pad,
  letterhead,
  style,
  children,
}: PageProps) {
  // The letterhead's clear area, the same with or without the artwork
  const top = Math.max(20, pad.topMm * MM);
  const bottom = Math.max(28, pad.bottomMm * MM);
  // With room above the content, the title sits up beside the logo
  const titleUp = top >= 100;
  return (
    <Page
      size="A4"
      style={[
        s.page,
        {
          paddingTop: top,
          paddingBottom: bottom,
          paddingLeft: PAD_LEFT,
          paddingRight: PAD_RIGHT,
        },
      ]}
    >
      {style === "letterhead" ? <LetterheadLayer image={letterhead} /> : null}

      {/* Title: up beside the logo on page one; a quiet marker on later pages */}
      <View style={titleUp ? s.titleBlock : { marginBottom: 18 }}>
        {title?.over ? (
          <Text style={s.titleOver}>{title.over.toUpperCase()}</Text>
        ) : null}
        <Text style={[s.title, title ? { fontSize: title.size } : {}]}>
          {(title?.text ?? kind).toUpperCase()}
        </Text>
        <View style={s.titleRule} />
        <Text style={s.number}>{number}</Text>
      </View>
      {titleUp ? (
        <View fixed style={[s.continued, { top: top - 28 }]}>
          <Text
            render={({ subPageNumber }) =>
              subPageNumber > 1
                ? `${kind.toUpperCase()} ${number}  ·  CONTINUED`
                : ""
            }
          />
        </View>
      ) : null}

      {children}

      {/* Page numbers, just above the letterhead's footer */}
      <View
        fixed
        style={[s.pageNo, { top: PAGE_H - Math.max(14, bottom - 22) - 10 }]}
      >
        <Text>
          {kind} {number}
        </Text>
        <Text
          render={({ subPageNumber, subPageTotalPages }) =>
            `Page ${subPageNumber} of ${subPageTotalPages}`
          }
        />
      </View>
    </Page>
  );
}

/** Tinted strip of dates and references under the title. */
function MetaStrip({ cells }: { cells: [string, string][] }) {
  return (
    <View style={s.meta}>
      {cells.map(([label, value], i) => (
        <View key={label} style={[s.metaCell, i > 0 ? s.metaRule : {}]}>
          <Text style={s.label}>{plainLabel(label)}</Text>
          <Text style={s.metaValue}>{value}</Text>
        </View>
      ))}
    </View>
  );
}

/** The customer's purchase order, set apart: they match our papers to it. */
function PoStrip({ po }: { po: PoRef | null | undefined }) {
  if (!po) return null;
  return (
    <View style={[s.attn, { marginTop: 14, paddingVertical: 7 }]} wrap={false}>
      <View style={s.attnCell}>
        <Text style={[s.label, { color: BRAND }]}>Purchase Order No</Text>
        <Text style={s.subjectText}>{po.number}</Text>
      </View>
      <View style={[s.attnSide, s.attnRule]}>
        <Text style={s.label}>Purchase Order Date</Text>
        <Text style={s.subjectText}>{formatDay(po.date)}</Text>
      </View>
    </View>
  );
}

/** The customer on the left, the person to call at SIRC on the right. */
function Parties({
  label,
  to,
  contactName,
  signer,
  seller,
  licence = false,
}: {
  label: string;
  to: { name: string; company: string | null; address: string | null };
  /** Person under the company name, when they aren't named elsewhere. */
  contactName: string | null;
  signer: DocSigner | null;
  seller: QuotationDoc["seller"];
  /** Invoices: the trade licence / BIN, which the letterhead doesn't carry. */
  licence?: boolean;
}) {
  return (
    <View style={s.parties}>
      <View style={s.party}>
        <Text style={[s.label, { color: BRAND }]}>{label}</Text>
        <Text style={s.partyName}>{to.company || to.name}</Text>
        {contactName ? <Text>{contactName}</Text> : null}
        {addressLines(to.address ?? "").map((line, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: lines are positional
          <Text key={i} style={s.quiet}>
            {line}
          </Text>
        ))}
      </View>
      <View style={s.contact}>
        <Text style={[s.label, { color: BRAND }]}>SIRC Contacts</Text>
        <Text style={s.partyName}>{signer?.name ?? "Sales team"}</Text>
        {signer?.designation ? <Text>{signer.designation}</Text> : null}
        <ContactLine icon="phone" text={signer?.phone || seller.phone} />
        <ContactLine icon="mail" text={signer?.email || seller.email} />
        {licence && seller.tradeLicence ? (
          <Text style={[s.quiet, { marginTop: 3 }]}>
            Trade licence / BIN: {seller.tradeLicence}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

/** Signature over a rule, with who signed under it. Blank space when there's no image. */
function SignBlock({
  lead,
  image,
  name,
  lines,
  width = 170,
  room = 40,
}: {
  lead?: string;
  image?: string | null;
  name: string;
  lines: (string | null | undefined)[];
  width?: number;
  /** Space left for signing by hand when there's no image. */
  room?: number;
}) {
  return (
    <View style={{ width }}>
      {lead ? <Text style={{ marginBottom: 4 }}>{lead}</Text> : null}
      {image ? (
        <Image src={image} style={s.signature} />
      ) : (
        <View style={{ height: room }} />
      )}
      <View style={s.signLine}>
        <Text style={s.signName}>{name}</Text>
        {lines.map((line) =>
          line ? (
            <Text key={line} style={s.quiet}>
              {line}
            </Text>
          ) : null,
        )}
      </View>
    </View>
  );
}

/* ----------------------------------------------- quotation and invoice */

function PricedPdf({ q, style }: { q: PrintDoc; style: QuotationPdfStyle }) {
  const itemCount = q.items.reduce((n, i) => n + i.quantity, 0);
  const { taxBase } = quotationTotals(q.items, {
    discount: q.discount,
    deliveryFee: 0,
    vatPercent: 0,
    aitPercent: 0,
  });
  const credit = q.kind === "Credit Note";
  const taxNote =
    !credit && taxBase !== q.subtotal - q.discount
      ? ` on ${money2(taxBase)}`
      : "";
  const taxed = q.vatAmount > 0 || q.aitAmount > 0;
  const adjusted = q.discount > 0 || q.deliveryFee > 0;
  const beforeTax = q.subtotal - q.discount + q.deliveryFee;
  const quickTerms = q.quick.filter(([, v]) => v);
  const seller = q.seller;
  const signer = q.signer;
  const { attentionName, attentionRole, contactName } = addressee(
    q.to,
    q.attention,
  );

  return (
    <DocFrame
      kind={q.kind}
      number={q.number}
      subject={q.subject ?? `${q.kind} for ${q.to.company || q.to.name}`}
      seller={seller}
      pad={q.pad}
      letterhead={q.letterhead}
      style={style}
    >
      <MetaStrip cells={q.dates} />
      <Parties
        label={q.forLabel}
        to={q.to}
        contactName={contactName}
        signer={signer}
        seller={seller}
        licence={q.kind !== "Quotation"}
      />

      {/* Kind Attention and the subject, set apart */}
      {q.attention || q.subject ? (
        <View style={s.attn} wrap={false}>
          {q.attention ? (
            <View style={q.subject ? s.attnSide : s.attnCell}>
              <Text style={[s.label, { color: BRAND }]}>Kind Attention</Text>
              <Text style={s.attnName}>{attentionName}</Text>
              {attentionRole ? (
                <Text style={s.quiet}>{attentionRole}</Text>
              ) : null}
            </View>
          ) : null}
          {q.subject ? (
            <View style={[s.attnCell, q.attention ? s.attnRule : {}]}>
              <Text style={s.label}>{credit ? "Reason" : "Subject"}</Text>
              <Text style={s.subjectText}>{q.subject}</Text>
            </View>
          ) : null}
        </View>
      ) : null}

      <PoStrip po={q.po} />

      {/* Lines; the header repeats on every page the table runs onto */}
      <View style={s.table}>
        <View style={s.tHead} fixed>
          <Text style={[s.th, s.cNo]}>#</Text>
          <Text style={[s.th, s.cDesc]}>Item &amp; description</Text>
          <Text style={[s.th, s.cOrigin]}>Country of{"\n"}origin</Text>
          <Text style={[s.th, s.cQty]}>Qty</Text>
          <Text style={[s.th, s.cUnit]}>Unit price</Text>
          <Text style={[s.th, s.cAmt]}>Amount</Text>
        </View>
        {q.items.map((item, i) => {
          const photo = pdfThumbUrl(item.imageUrl);
          return (
            <View
              // biome-ignore lint/suspicious/noArrayIndexKey: lines are positional
              key={i}
              style={s.tRow}
              wrap={lineCount(item) > 16}
              minPresenceAhead={60}
            >
              <Text style={[s.cNo, s.quiet]}>
                {String(i + 1).padStart(2, "0")}
              </Text>
              {/* The photo sits in the left padding, so text keeps its indent on the next page */}
              <View
                style={[
                  s.cDesc,
                  photo ? { paddingLeft: 50, minHeight: 40 } : {},
                ]}
              >
                {photo ? <Image src={photo} style={s.thumb} /> : null}
                <Text style={s.itemName}>{item.name}</Text>
                <ItemDetails item={item} />
              </View>
              <Text style={s.cOrigin}>
                {item.origin?.trim() || DEFAULT_ORIGIN}
              </Text>
              <View style={s.cQty}>
                <Text>{item.quantity ? qtyShort(item.quantity) : "-"}</Text>
                {item.unit && item.quantity ? (
                  <Text style={s.unit}>{item.unit}</Text>
                ) : null}
              </View>
              <Text style={s.cUnit}>
                {item.quantity ? money2(item.unitPrice) : "-"}
              </Text>
              <Text style={[s.cAmt, s.bold]}>{money2(item.lineTotal)}</Text>
            </View>
          );
        })}
      </View>

      {/* Amount in words and totals */}
      <View style={s.summary} wrap={false}>
        <View style={s.words}>
          <Text style={s.label}>Amount in words</Text>
          <Text style={s.wordsText}>{takaInWords(q.total)}</Text>
          <Text style={[s.quiet, { marginTop: 8, fontSize: 8 }]}>
            {q.items.length} item{q.items.length === 1 ? "" : "s"} ·{" "}
            {qtyShort(itemCount)} unit{itemCount === 1 ? "" : "s"} · prices in
            BDT
          </Text>
        </View>
        <View style={s.totals}>
          <TotalLine label="Subtotal" value={money2(q.subtotal)} />
          {q.discount > 0 ? (
            <TotalLine
              label={`Discount${q.discountPercent ? ` (${formatPercent(q.discountPercent)}%)` : ""}`}
              value={`-${money2(q.discount)}`}
            />
          ) : null}
          {q.deliveryFee > 0 ? (
            <TotalLine label="Delivery" value={money2(q.deliveryFee)} />
          ) : null}
          {taxed && adjusted ? (
            <TotalLine label="Total before tax" value={money2(beforeTax)} />
          ) : null}
          {q.vatPercent > 0 ? (
            <TotalLine
              label={`VAT (${formatPercent(q.vatPercent)}%${taxNote})`}
              value={money2(q.vatAmount)}
            />
          ) : null}
          {q.aitPercent > 0 ? (
            <TotalLine
              label={`AIT (${formatPercent(q.aitPercent)}%${taxNote})`}
              value={money2(q.aitAmount)}
            />
          ) : null}
          {q.adjustment ? (
            <TotalLine
              label={q.adjustmentLabel || "Adjustment"}
              value={`${q.adjustment < 0 ? "-" : ""}${money2(Math.abs(q.adjustment))}`}
            />
          ) : null}
          <View style={s.grand}>
            <Text style={s.grandLabel}>
              {credit ? "TOTAL CREDIT" : "GRAND TOTAL"}
            </Text>
            <Text style={s.grandValue}>BDT {money2(q.total)}</Text>
          </View>
          {q.paid !== undefined ? (
            <>
              <View style={{ marginTop: 4 }}>
                {q.credited ? (
                  <TotalLine
                    label="Credit notes"
                    value={`-${money2(q.credited)}`}
                  />
                ) : null}
                <TotalLine label="Payment made" value={money2(q.paid)} />
              </View>
              <View style={s.due}>
                <Text style={s.grandLabel}>BALANCE DUE</Text>
                <Text style={s.grandValue}>
                  BDT{" "}
                  {money2(Math.max(0, q.total - (q.credited ?? 0) - q.paid))}
                </Text>
              </View>
            </>
          ) : null}
        </View>
      </View>

      {quickTerms.length ? (
        <View style={s.quick} wrap={false}>
          {quickTerms.map(([label, value], i) => (
            <View
              key={label}
              style={[
                s.quickCell,
                i > 0 ? { ...s.metaRule, paddingLeft: 12 } : {},
              ]}
            >
              <Text style={s.label}>{label}</Text>
              <Text>{value}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {q.notes ? (
        <View style={s.section}>
          <Text style={s.label}>Notes</Text>
          <Text style={s.body}>{q.notes}</Text>
        </View>
      ) : null}

      {q.terms ? (
        <View style={s.section}>
          <Text style={s.label} minPresenceAhead={40}>
            Terms &amp; conditions
          </Text>
          <View style={s.terms}>
            <TermsText text={q.terms} />
          </View>
        </View>
      ) : null}

      {/* Sign-off */}
      {q.closing ? (
        <Text style={[s.body, { marginTop: 22 }]}>{q.closing}</Text>
      ) : null}
      <View style={{ marginTop: q.closing ? 12 : 26 }} wrap={false}>
        <SignBlock
          lead={
            q.kind === "Quotation"
              ? "With best regards,"
              : `For ${seller.name},`
          }
          image={signer?.signatureUrl}
          name={signer?.name ?? "Sales team"}
          room={q.kind === "Quotation" ? 18 : 30}
          lines={[
            signer?.designation,
            q.kind === "Quotation" ? seller.name : "Authorised signature",
          ]}
        />
      </View>
    </DocFrame>
  );
}

/** Any priced document (quotation, invoice) as a PDF. */
export function renderDocumentPdf(
  d: PrintDoc,
  style: QuotationPdfStyle = "letterhead",
) {
  return renderToBuffer(<PricedPdf q={d} style={style} />);
}

/** The quotation in the shared document layout (PDF and on-screen sheet). */
export const quotationPrintDoc = (q: QuotationDoc): PrintDoc => ({
  ...q,
  kind: "Quotation",
  forLabel: "Quotation For",
  dates: [
    ["Quotation Date :", formatDay(q.quoteDate)],
    ["Valid Until :", formatDay(q.validUntil)],
    ["Quotation Number :", q.number],
    // The customer's own number, else the lead it answers
    ...(q.reference || q.requestRef
      ? [
          ["Customer Reference :", (q.reference || q.requestRef) as string] as [
            string,
            string,
          ],
        ]
      : []),
  ],
  quick: [
    ["Delivery", q.deliveryTime],
    ["Warranty", q.warranty],
    ["Payment", q.paymentTerms],
  ],
});

export function renderQuotationPdf(
  q: QuotationDoc,
  style: QuotationPdfStyle = "letterhead",
) {
  return renderDocumentPdf(quotationPrintDoc(q), style);
}

/* --------------------------------------------------------- money receipt */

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

/* ------------------------------------------------------- delivery challan */

/**
 * What left with this delivery, without prices: every item with its serial numbers (a
 * blank to write in when missing) and what it includes, then any extra accessories.
 */
function DeliveryPdf({
  d,
  style,
}: {
  d: DeliveryDoc;
  style: QuotationPdfStyle;
}) {
  const by = d.preparedBy;
  return (
    <DocFrame
      kind="Delivery Challan"
      number={d.number}
      subject={`Delivery to ${d.shipTo.company || d.shipTo.name}`}
      seller={d.seller}
      pad={d.pad}
      letterhead={d.letterhead}
      style={style}
    >
      <MetaStrip
        cells={[
          ["Challan Date", formatDay(d.date)],
          ["Challan Number", d.number],
          ...(d.orderNumber
            ? [["Sales Order", d.orderNumber] as [string, string]]
            : []),
          ...(d.quotation
            ? [["Quotation Number", d.quotation.number] as [string, string]]
            : []),
        ]}
      />
      <Parties
        label="Deliver To"
        to={d.shipTo}
        contactName={d.shipTo.company ? d.shipTo.name : null}
        signer={by}
        seller={d.seller}
      />
      <PoStrip po={d.po} />

      <View style={s.table}>
        <View style={s.tHead} fixed>
          <Text style={[s.th, s.cNo]}>#</Text>
          <Text style={[s.th, s.cDesc]}>Item &amp; description</Text>
          <Text style={[s.th, s.cCount]}>Quantity</Text>
        </View>
        {d.items.map((item, i) => (
          <View
            key={item.id}
            style={[s.tRow, { paddingVertical: 7 }]}
            wrap={item.serials.length + item.includes.length * 6 > 60}
            minPresenceAhead={i === d.items.length - 1 ? 30 : 0}
          >
            <Text style={[s.cNo, s.quiet]}>
              {String(i + 1).padStart(2, "0")}
            </Text>
            <View style={s.cDesc}>
              <Text style={s.itemName}>{item.name}</Text>
              <View style={s.itemDetails}>
                <ModelBrand item={item} inline />
                <Text style={{ marginTop: 2, color: INK }}>
                  <Text style={s.bold}>
                    Serial No{item.serials.length > 1 ? "s" : ""}:{" "}
                  </Text>
                  {item.serials.length
                    ? item.serials.join(", ")
                    : "_____________________________"}
                </Text>
                {item.repairs.length ? (
                  <Text style={{ color: INK }}>
                    <Text style={s.bold}>Repair Job: </Text>
                    {item.repairs.map((r) => r.number).join(", ")}
                  </Text>
                ) : null}
                {item.includes.length ? (
                  <>
                    <Text style={s.detailHead}>Includes</Text>
                    <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
                      {item.includes.map((line, n) => (
                        <Text
                          // biome-ignore lint/suspicious/noArrayIndexKey: lines are positional
                          key={n}
                          // Longer lists go in two columns, to keep the signatures on the page
                          style={{
                            width: item.includes.length > 3 ? "50%" : "100%",
                            paddingRight: 8,
                          }}
                        >
                          • {line}
                        </Text>
                      ))}
                    </View>
                  </>
                ) : null}
              </View>
            </View>
            <Text style={[s.cCount, s.bold]}>
              {[qtyShort(item.quantity), item.unit].filter(Boolean).join(" ")}
            </Text>
          </View>
        ))}
        <View style={s.countRow} wrap={false}>
          <Text style={s.quiet}>
            {d.items.length} item{d.items.length === 1 ? "" : "s"}
          </Text>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <Text style={[s.grandLabel, { color: BRAND, marginRight: 14 }]}>
              TOTAL QUANTITY
            </Text>
            <Text style={[s.bold, { fontSize: 11 }]}>{qtyShort(d.units)}</Text>
          </View>
        </View>
      </View>

      {d.accessories.length ? (
        <View style={[s.attn, { marginTop: 10 }]} wrap={false}>
          <View style={s.attnCell}>
            <Text style={[s.label, { color: BRAND }]}>Extra Accessories</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
              {d.accessories.map((a, n) => (
                <Text
                  // biome-ignore lint/suspicious/noArrayIndexKey: lines are positional
                  key={n}
                  style={{ width: "50%", paddingRight: 10 }}
                >
                  • {a}
                </Text>
              ))}
            </View>
          </View>
        </View>
      ) : null}

      {d.notes ? (
        <View style={s.section}>
          <Text style={s.label}>Notes</Text>
          <Text style={s.body}>{d.notes}</Text>
        </View>
      ) : null}

      <View wrap={false}>
        {d.deliveryNote ? (
          <Text style={[s.body, { marginTop: 16 }]}>{d.deliveryNote}</Text>
        ) : null}
        <View style={[s.signRow, { marginTop: 14 }]}>
          <SignBlock
            width={200}
            image={by?.signatureUrl}
            name={`For ${d.seller.name}`}
            lines={[by?.name, by?.designation]}
          />
          <SignBlock
            width={200}
            name="Received by"
            lines={["Name, signature & seal", "Date:"]}
          />
        </View>
      </View>
    </DocFrame>
  );
}

export function renderDeliveryPdf(
  d: DeliveryDoc,
  style: QuotationPdfStyle = "letterhead",
) {
  return renderToBuffer(<DeliveryPdf d={d} style={style} />);
}

/* -------------------------------------------------- warranty certificate */

const partTitle = {
  PRODUCT: { text: "Warranty Certificate", size: 21 },
  REPAIR: { over: "Repair Service", text: "Warranty Certificate", size: 21 },
};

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

/* --------------------------------------------------------- repair papers */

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

/* -------------------------------------------------------- purchase order */

/** Our order to a supplier, priced in their currency. */
function PurchasePdf({
  p,
  style,
}: {
  p: PurchaseDoc;
  style: QuotationPdfStyle;
}) {
  const priced = p.total > 0;
  const quick = (
    [
      ["Shipping", p.shipping],
      ["Payment", p.paymentTerms],
      ["Expected by", p.expectedDate ? formatDay(p.expectedDate) : null],
    ] as [string, string | null][]
  ).filter(([, v]) => v);
  return (
    <DocFrame
      kind="Purchase Order"
      number={p.number}
      subject={`Purchase order to ${p.supplier.name}`}
      seller={p.seller}
      pad={p.pad}
      letterhead={p.letterhead}
      style={style}
    >
      <MetaStrip
        cells={[
          ["Order Date", formatDay(p.orderDate)],
          ["Order Number", p.number],
          ["Currency", p.currency],
          ...(p.reference
            ? [["Your Reference", p.reference] as [string, string]]
            : []),
        ]}
      />
      <Parties
        label="Supplier"
        to={{
          name: p.supplier.name,
          company: null,
          address: p.supplier.address,
        }}
        contactName={p.attention ? `Attention: ${p.attention}` : null}
        signer={p.signer}
        seller={p.seller}
      />

      <View style={s.table}>
        <View style={s.tHead} fixed>
          <Text style={[s.th, s.cNo]}>#</Text>
          <Text style={[s.th, s.cDesc]}>Item &amp; description</Text>
          <Text style={[s.th, s.cQty]}>Qty</Text>
          {priced ? (
            <>
              <Text style={[s.th, s.cUnit]}>Unit price</Text>
              <Text style={[s.th, s.cAmt]}>Amount</Text>
            </>
          ) : null}
        </View>
        {p.items.map((item, i) => (
          <View
            // biome-ignore lint/suspicious/noArrayIndexKey: lines are positional
            key={i}
            style={s.tRow}
            wrap={splitLines(item.details).length > 16}
          >
            <Text style={[s.cNo, s.quiet]}>
              {String(i + 1).padStart(2, "0")}
            </Text>
            <View style={s.cDesc}>
              <Text style={s.itemName}>{item.name}</Text>
              <View style={s.itemDetails}>
                <ModelBrand item={item} />
                {item.details ? (
                  <Text style={{ marginTop: 2 }}>{item.details}</Text>
                ) : null}
              </View>
            </View>
            <View style={s.cQty}>
              <Text>{qtyShort(item.quantity)}</Text>
              {item.unit ? <Text style={s.unit}>{item.unit}</Text> : null}
            </View>
            {priced ? (
              <>
                <Text style={s.cUnit}>{money2(item.unitPrice)}</Text>
                <Text style={[s.cAmt, s.bold]}>{money2(item.lineTotal)}</Text>
              </>
            ) : null}
          </View>
        ))}
      </View>

      <View style={s.summary} wrap={false}>
        <View style={s.words}>
          <Text style={[s.label, { color: BRAND }]}>Deliver To</Text>
          {addressLines(p.deliverTo).map((line, i) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: lines are positional
            <Text key={i} style={i ? s.quiet : s.bold}>
              {line}
            </Text>
          ))}
        </View>
        {priced ? (
          <View style={s.totals}>
            <TotalLine label="Subtotal" value={money2(p.subtotal)} />
            {p.discount ? (
              <TotalLine label="Discount" value={`-${money2(p.discount)}`} />
            ) : null}
            {p.freight ? (
              <TotalLine label="Freight / delivery" value={money2(p.freight)} />
            ) : null}
            {p.vatAmount ? (
              <TotalLine
                label={`VAT (${formatPercent(p.vatPercent)}%)`}
                value={money2(p.vatAmount)}
              />
            ) : null}
            {p.adjustment ? (
              <TotalLine
                label="Adjustment"
                value={`${p.adjustment < 0 ? "-" : ""}${money2(Math.abs(p.adjustment))}`}
              />
            ) : null}
            <View style={s.grand}>
              <Text style={s.grandLabel}>TOTAL</Text>
              <Text style={s.grandValue}>
                {p.currency} {money2(p.total)}
              </Text>
            </View>
          </View>
        ) : null}
      </View>

      {quick.length ? (
        <View style={s.quick} wrap={false}>
          {quick.map(([label, value], i) => (
            <View
              key={label}
              style={[
                s.quickCell,
                i > 0 ? { ...s.metaRule, paddingLeft: 12 } : {},
              ]}
            >
              <Text style={s.label}>{label}</Text>
              <Text>{value}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {/* Side by side and kept together, so a signature never lands alone on a new page */}
      <View
        style={{ marginTop: 6, flexDirection: "row", gap: 24 }}
        wrap={(p.notes?.length ?? 0) > 1200}
      >
        <View style={{ flex: 1 }}>
          {p.notes ? (
            <>
              <Text style={s.label}>Notes</Text>
              <Text style={s.body}>{p.notes}</Text>
            </>
          ) : null}
        </View>
        <View style={{ width: 190 }} wrap={false}>
          <SignBlock
            lead={`For ${p.seller.name},`}
            image={p.signer?.signatureUrl}
            name={p.signer?.name ?? "Purchase department"}
            room={18}
            lines={[p.signer?.designation, "Authorised signature"]}
          />
        </View>
      </View>
    </DocFrame>
  );
}

export function renderPurchasePdf(
  p: PurchaseDoc,
  style: QuotationPdfStyle = "letterhead",
) {
  return renderToBuffer(<PurchasePdf p={p} style={style} />);
}
