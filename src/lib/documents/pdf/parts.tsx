// src/lib/documents/pdf/parts.tsx
// The parts our printed documents are made of: the page with the letterhead, who it's for,
// an item's details, and the signature.
import type { DocHouse } from "@/lib/documents/house";
import "server-only";
import {
  Document,
  Font,
  Image,
  Page,
  Path,
  Polygon,
  Rect,
  Svg,
  Text,
  View,
} from "@react-pdf/renderer";
import type { ReactNode } from "react";
import { formatDay } from "@/lib/dates";
import type { PoRef } from "@/lib/documents/customer-po";
import { LOGO_PNG_BASE64 } from "@/lib/documents/logo";
import type { DocSigner } from "@/lib/documents/signer";
import { plainLabel, splitLines } from "@/lib/documents/text";
import {
  WATERMARK_PNG_BASE64,
  WATERMARK_RATIO,
} from "@/lib/documents/watermark";
import type { QuotationDoc } from "@/lib/quotations/document";
import type { QuotationPdfStyle } from "./priced";
import {
  ACCENT,
  BRAND,
  INK,
  MM,
  PAD_LEFT,
  PAD_RIGHT,
  PAGE_H,
  PAGE_W,
  s,
} from "./styles";

// Never break words with hyphens ("Hun-dred"): wrap whole words only
Font.registerHyphenationCallback((word) => [word]);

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

/** Terms text: a short line ending in ":" is a heading, the rest are paragraphs. */
export function TermsText({ text }: { text: string }) {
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
export const addressLines = (text: string) =>
  text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

type Item = QuotationDoc["items"][number];

/** Rough height of a line item, to let very long ones break across pages. */
export const lineCount = (item: Item) =>
  splitLines(item.highlights).length +
  splitLines(item.inTheBox).length +
  splitLines(item.details).length +
  6;

/** Model and brand stand out, in bold dark ink. */
export function ModelBrand({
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
export function ItemDetails({ item }: { item: Item }) {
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

export function TotalLine({ label, value }: { label: string; value: string }) {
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
  pad: DocHouse["pad"];
  letterhead?: string | null;
  style: QuotationPdfStyle;
  children: ReactNode;
};

/** One document in a file of its own. */
export function DocFrame({
  subject,
  seller,
  ...page
}: PageProps & { subject: string; seller: DocHouse["seller"] }) {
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
export function DocPage({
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
export function MetaStrip({ cells }: { cells: [string, string][] }) {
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
export function PoStrip({ po }: { po: PoRef | null | undefined }) {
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
export function Parties({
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
  seller: DocHouse["seller"];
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
export function SignBlock({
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
